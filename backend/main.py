import hashlib, os, secrets, time, uuid, re
from contextlib import asynccontextmanager
from collections import defaultdict, deque
from pathlib import Path
from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    Request,
    Response,
    UploadFile,
    File,
    Form,
)
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import select, delete, func, or_
from argon2 import PasswordHasher
from .db import (
    Base,
    engine,
    Session,
    User,
    LoginSession,
    Reset,
    Case,
    Record,
    Log,
    ROOT,
    DEV,
    serialize,
    now,
)
from .forensics import hashes, metadata, extract, CHUNK
from .jobs import dispatch
from .reports import generate, REPORT_TYPES

ph = PasswordHasher()
ADMIN = {"SUPER_ADMIN", "FORENSIC_MANAGER"}


def uid():
    return str(uuid.uuid4())


def digest(t):
    return hashlib.sha256(t.encode()).hexdigest()


def audit(db, user, action, case=None, record=None, kind="audit"):
    db.add(
        Log(
            id=uid(),
            kind=kind,
            case_id=case,
            record_id=record,
            actor_id=user.id,
            action=action,
        )
    )


@asynccontextmanager
async def lifespan(app):
    if DEV:
        Base.metadata.create_all(engine)
    yield


app = FastAPI(title="BakarCipher DiskTrace", version="1.0.0", lifespan=lifespan)


def getdb():
    with Session() as db:
        yield db


def current(req: Request, db=Depends(getdb)):
    token = req.cookies.get("disktrace_session", "")
    s = db.get(LoginSession, digest(token))
    if not s or s.expires < time.time():
        raise HTTPException(401, "Sign in to continue")
    u = db.get(User, s.user_id)
    if not u or not u.active:
        raise HTTPException(401, "Account inactive")
    if req.method not in ("GET", "HEAD", "OPTIONS") and not secrets.compare_digest(
        req.headers.get("x-csrf-token", ""), s.csrf
    ):
        raise HTTPException(403, "Invalid CSRF token")
    return u


def writer(u):
    if u.role == "VIEWER":
        raise HTTPException(403, "Read-only role")


def admin(u):
    if u.role not in ADMIN:
        raise HTTPException(403, "Administrator role required")


def case_access(db, u, id):
    c = db.get(Case, id)
    if not c or (u.role not in ADMIN and c.owner_id != u.id):
        raise HTTPException(404, "Case not found")
    return c


def record_access(db, u, id):
    r = db.get(Record, id)
    if not r:
        raise HTTPException(404, "Record not found")
    case_access(db, u, r.case_id)
    return r


def stored(r):
    if not r.path:
        raise HTTPException(400, "No stored file")
    p = Path(r.path).resolve()
    if not p.is_relative_to(ROOT) or not p.is_file():
        raise HTTPException(404, "Stored artifact unavailable")
    return p


attempts = defaultdict(deque)


def throttle(req, key):
    k = (req.client.host if req.client else "local", key)
    q = attempts[k]
    t = time.time()
    while q and q[0] < t - 900:
        q.popleft()
    if len(q) >= 10:
        raise HTTPException(429, "Too many attempts; retry in 15 minutes")
    q.append(t)


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=10, max_length=128)
    name: str = Field(default="", max_length=120)


def email(v):
    v = v.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", v):
        raise HTTPException(422, "Enter a valid email")
    return v


@app.post("/api/auth/register")
def register(data: Credentials, req: Request, db=Depends(getdb)):
    throttle(req, "register")
    em = email(data.email)
    if db.scalar(select(User).where(User.email == em)):
        raise HTTPException(409, "Email already registered")
    u = User(
        id=uid(),
        email=em,
        name=data.name or em.split("@")[0],
        password=ph.hash(data.password),
        role="INVESTIGATOR",
    )
    db.add(u)
    db.flush()
    audit(db, u, "Registered account")
    db.commit()
    return {"ok": True}


@app.post("/api/auth/login")
def login(data: Credentials, req: Request, res: Response, db=Depends(getdb)):
    throttle(req, "login")
    u = db.scalar(select(User).where(User.email == email(data.email)))
    try:
        if not u or not u.active:
            ph.verify(ph.hash("invalid-placeholder"), data.password)
            raise ValueError()
        ph.verify(u.password, data.password)
    except Exception:
        raise HTTPException(401, "Invalid email or password")
    token = secrets.token_urlsafe(48)
    csrf = secrets.token_hex(32)
    db.add(
        LoginSession(
            token=digest(token),
            user_id=u.id,
            csrf=csrf,
            expires=int(time.time() + 28800),
        )
    )
    audit(db, u, "Signed in")
    db.commit()
    res.set_cookie(
        "disktrace_session",
        token,
        httponly=True,
        samesite="strict",
        secure=not DEV,
        max_age=28800,
    )
    return {"user": serialize(u), "csrf": csrf}


@app.get("/api/auth/me")
def me(req: Request, u=Depends(current), db=Depends(getdb)):
    s = db.get(LoginSession, digest(req.cookies["disktrace_session"]))
    return {"user": serialize(u), "csrf": s.csrf, "development": DEV}


@app.post("/api/auth/logout")
def logout(req: Request, res: Response, u=Depends(current), db=Depends(getdb)):
    db.delete(db.get(LoginSession, digest(req.cookies["disktrace_session"])))
    db.commit()
    res.delete_cookie("disktrace_session")
    return {"ok": True}


class Forgot(BaseModel):
    email: str


@app.post("/api/auth/forgot")
def forgot(data: Forgot, req: Request):
    throttle(req, "forgot")
    email(data.email)
    return {
        "message": "If this account exists, contact your administrator for a password reset."
    }


class ResetInput(BaseModel):
    token: str
    password: str = Field(min_length=10, max_length=128)


@app.post("/api/auth/reset")
def reset(data: ResetInput, req: Request, db=Depends(getdb)):
    throttle(req, "reset")
    r = db.get(Reset, digest(data.token))
    if not r or r.expires < time.time():
        raise HTTPException(400, "Invalid or expired reset token")
    u = db.get(User, r.user_id)
    u.password = ph.hash(data.password)
    db.execute(delete(LoginSession).where(LoginSession.user_id == u.id))
    db.delete(r)
    audit(db, u, "Password reset; sessions revoked")
    db.commit()
    return {"ok": True}


class CaseInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=10000)
    objectives: str = Field(default="", max_length=10000)
    priority: str = "Medium"
    status: str = "Open"
    owner_id: str | None = None


def valid_case(d):
    if d.priority not in ("Low", "Medium", "High", "Critical") or d.status not in (
        "Open",
        "In Progress",
        "Under Review",
        "Completed",
        "Archived",
    ):
        raise HTTPException(422, "Invalid case status or priority")


@app.get("/api/cases")
def cases(
    q: str = "",
    status: str = "",
    offset: int = 0,
    limit: int = 50,
    u=Depends(current),
    db=Depends(getdb),
):
    stmt = select(Case)
    if u.role not in ADMIN:
        stmt = stmt.where(Case.owner_id == u.id)
    if q:
        stmt = stmt.where(Case.title.ilike("%" + q + "%"))
    if status:
        stmt = stmt.where(Case.status == status)
    return [
        serialize(c)
        for c in db.scalars(
            stmt.order_by(Case.created.desc())
            .offset(max(0, offset))
            .limit(min(max(1, limit), 100))
        )
    ]


@app.post("/api/cases")
def create_case(d: CaseInput, u=Depends(current), db=Depends(getdb)):
    writer(u)
    valid_case(d)
    owner = d.owner_id or u.id
    if owner != u.id:
        admin(u)
    if not db.get(User, owner):
        raise HTTPException(422, "Investigator not found")
    c = Case(id=uid(), **d.model_dump(exclude={"owner_id"}), owner_id=owner)
    db.add(c)
    db.flush()
    audit(db, u, "Created case " + c.title, c.id)
    db.commit()
    return serialize(c)


@app.patch("/api/cases/{id}")
def edit_case(id: str, d: CaseInput, u=Depends(current), db=Depends(getdb)):
    writer(u)
    c = case_access(db, u, id)
    valid_case(d)
    for k, v in d.model_dump(exclude={"owner_id"}).items():
        setattr(c, k, v)
    if d.owner_id and d.owner_id != c.owner_id:
        admin(u)
        if not db.get(User, d.owner_id):
            raise HTTPException(422, "Investigator not found")
        c.owner_id = d.owner_id
    audit(db, u, "Updated case " + c.title, c.id)
    db.commit()
    return serialize(c)


@app.get("/api/records")
def records(
    case_id: str,
    kind: str = "",
    parent_id: str = "",
    q: str = "",
    status: str = "",
    offset: int = 0,
    limit: int = 100,
    u=Depends(current),
    db=Depends(getdb),
):
    case_access(db, u, case_id)
    s = select(Record).where(Record.case_id == case_id)
    if kind:
        s = s.where(Record.kind == kind)
    if parent_id:
        s = s.where(Record.parent_id == parent_id)
    if status:
        s = s.where(Record.status == status)
    if q:
        s = s.where(
            or_(
                Record.name.ilike("%" + q + "%"),
                Record.details["full_path"].as_string().ilike("%" + q + "%"),
            )
        )
    total = db.scalar(select(func.count()).select_from(s.subquery()))
    rows = list(
        db.scalars(
            s.order_by(Record.created.desc())
            .offset(max(0, offset))
            .limit(min(max(1, limit), 200))
        )
    )
    return {"total": total, "items": [serialize(r) for r in rows]}


MAX_UPLOAD = int(os.environ.get("MAX_UPLOAD_BYTES", 2 * 1024**3))
QUOTA = int(os.environ.get("STORAGE_QUOTA_BYTES", 20 * 1024**3))


@app.post("/api/upload")
async def upload(
    case_id: str = Form(...),
    kind: str = Form(...),
    description: str = Form(""),
    file: UploadFile = File(...),
    u=Depends(current),
    db=Depends(getdb),
):
    writer(u)
    case_access(db, u, case_id)
    if kind not in ("image", "evidence", "metadata", "hash"):
        raise HTTPException(422, "Invalid upload type")
    name = Path((file.filename or "upload").replace("\\", "/")).name[:200]
    ext = Path(name).suffix.lower()
    if kind == "image" and ext not in (".raw", ".dd", ".img", ".e01"):
        raise HTTPException(415, "Use RAW, DD, IMG or E01")
    used = sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file())
    id = uid()
    dest = ROOT / "originals" / (id + ext)
    size = 0
    h = hashlib.sha256()
    try:
        with open(dest, "xb") as out:
            while block := await file.read(CHUNK):
                size += len(block)
                if size > MAX_UPLOAD or used + size > QUOTA:
                    raise HTTPException(413, "Upload or storage quota exceeded")
                out.write(block)
                h.update(block)
        if size == 0:
            raise HTTPException(422, "Empty upload")
        with open(dest, "rb") as f:
            signature = f.read(8)
        if (
            kind == "image"
            and ext == ".e01"
            and signature != b"EVF\x09\x0d\x0a\xff\x00"
        ):
            raise HTTPException(415, "Invalid E01 header")
        dest.chmod(0o444)
        details = {
            "description": description,
            "source_timestamps": None,
            "format_validation": "EWF header verified"
            if ext == ".e01"
            else "Raw format has no universal signature; filesystem validation occurs during analysis",
        }
        if kind in ("metadata", "hash"):
            details.update(
                metadata(dest, name) if kind == "metadata" else {"hashes": hashes(dest)}
            )
        r = Record(
            id=id,
            kind=kind,
            case_id=case_id,
            name=name,
            path=str(dest),
            size=size,
            sha256=h.hexdigest(),
            details=details,
            status="Ready" if kind == "image" else "Collected",
        )
        db.add(r)
        db.flush()
        audit(db, u, "Collected upload: " + name, case_id, id, "custody")
        db.commit()
        return serialize(r)
    except Exception:
        db.rollback()
        if dest.exists():
            dest.chmod(0o600)
            dest.unlink()
        raise
    finally:
        await file.close()


class JobInput(BaseModel):
    operation: str = "analyze"
    start: int = Field(default=0, ge=0)
    length: int = Field(default=16777216, gt=0, le=268435456)


@app.post("/api/images/{id}/jobs")
def start_job(id: str, d: JobInput, u=Depends(current), db=Depends(getdb)):
    writer(u)
    r = record_access(db, u, id)
    stored(r)
    if r.kind != "image" or d.operation not in ("analyze", "carve"):
        raise HTTPException(422, "Invalid operation")
    if r.name.lower().endswith(".e01") and d.operation == "carve":
        raise HTTPException(
            422, "Carve only raw images; E01 container bytes are not disk offsets"
        )
    existing = db.scalar(
        select(Record).where(
            Record.parent_id == id,
            Record.kind == "job",
            Record.status.in_(["Queued", "Running"]),
        )
    )
    if existing:
        raise HTTPException(409, "An image job is already active")
    if d.operation == "analyze" and db.scalar(
        select(Record).where(Record.parent_id == id, Record.kind == "file")
    ):
        raise HTTPException(
            409,
            "Inventory already exists; upload a new working examination to analyze again",
        )
    job = Record(
        id=uid(),
        kind="job",
        case_id=r.case_id,
        parent_id=id,
        name=d.operation.title(),
        status="Queued",
        details={**d.model_dump(), "actor": u.id},
    )
    db.add(job)
    db.flush()
    audit(db, u, "Queued " + d.operation, r.case_id, r.id, "custody")
    db.commit()
    try:
        dispatch(job.id)
    except Exception as e:
        job.status = "Failed"
        job.details = {**job.details, "error": str(e)}
        db.commit()
        raise HTTPException(503, "Worker unavailable")
    return serialize(job)


@app.post("/api/jobs/{id}/cancel")
def cancel(id: str, u=Depends(current), db=Depends(getdb)):
    writer(u)
    r = record_access(db, u, id)
    if r.kind != "job" or r.status not in ("Queued", "Running"):
        raise HTTPException(409, "Job is not active")
    r.status = "Canceled"
    audit(db, u, "Requested job cancellation", r.case_id, r.id)
    db.commit()
    return serialize(r)


class Reason(BaseModel):
    reason: str = Field(min_length=3, max_length=2000)


@app.post("/api/files/{id}/extract")
def recover(id: str, d: Reason, u=Depends(current), db=Depends(getdb)):
    writer(u)
    r = record_access(db, u, id)
    if r.kind != "file":
        raise HTTPException(422, "Select a filesystem entry")
    image = record_access(db, u, r.parent_id)
    rid = uid()
    dest = ROOT / "recovered" / rid
    try:
        result = extract(stored(image), r.details, dest)
    except Exception as e:
        dest.unlink(missing_ok=True)
        audit(db, u, "Extraction failed: " + str(e)[:300], r.case_id, r.id, "custody")
        db.commit()
        raise HTTPException(422, str(e))
    hs = hashes(dest)
    out = Record(
        id=rid,
        kind="recovered",
        case_id=r.case_id,
        parent_id=r.id,
        name=r.name,
        path=str(dest),
        size=dest.stat().st_size,
        sha256=hs["sha256"],
        status="Extracted" if result["complete_length"] else "Partially Recoverable",
        details={**result, "hashes": hs, "reason": d.reason},
    )
    db.add(out)
    db.flush()
    audit(db, u, "Extracted file: " + d.reason, r.case_id, r.id, "custody")
    db.commit()
    return serialize(out)


@app.post("/api/records/{id}/bookmark")
def bookmark(id: str, d: Reason, u=Depends(current), db=Depends(getdb)):
    writer(u)
    r = record_access(db, u, id)
    if not r.path:
        raise HTTPException(
            422, "Extract filesystem content before collecting it as evidence"
        )
    e = Record(
        id=uid(),
        kind="evidence",
        case_id=r.case_id,
        parent_id=r.id,
        name=r.name,
        path=r.path,
        size=r.size,
        sha256=r.sha256,
        status="Collected",
        details={"description": d.reason, "source": r.id},
    )
    db.add(e)
    db.flush()
    audit(db, u, "Collected evidence: " + d.reason, r.case_id, e.id, "custody")
    db.commit()
    return serialize(e)


class Verify(BaseModel):
    algorithm: str = "sha256"
    expected: str = Field(default="", max_length=128)


@app.post("/api/records/{id}/verify")
def verify(id: str, d: Verify, u=Depends(current), db=Depends(getdb)):
    writer(u)
    r = record_access(db, u, id)
    if d.algorithm not in ("md5", "sha1", "sha256", "sha512"):
        raise HTTPException(422, "Unsupported hash")
    hs = hashes(stored(r))
    expected = d.expected.strip().lower() or (
        r.sha256 if d.algorithm == "sha256" else ""
    )
    match = secrets.compare_digest(hs[d.algorithm], expected) if expected else None
    h = Record(
        id=uid(),
        kind="hash",
        case_id=r.case_id,
        parent_id=r.id,
        name=r.name,
        path=r.path,
        size=r.size,
        sha256=hs["sha256"],
        status="Verified"
        if match
        else ("Mismatch" if match is False else "Calculated"),
        details={
            "hashes": hs,
            "algorithm": d.algorithm,
            "expected": expected,
            "match": match,
        },
    )
    db.add(h)
    audit(db, u, f"Integrity {h.status}: {d.algorithm}", r.case_id, r.id, "custody")
    db.commit()
    return serialize(h)


@app.get("/api/records/{id}/download")
def download(id: str, reason: str, u=Depends(current), db=Depends(getdb)):
    if len(reason.strip()) < 3:
        raise HTTPException(422, "Access reason is required")
    r = record_access(db, u, id)
    p = stored(r)
    audit(db, u, "Downloaded: " + reason, r.case_id, r.id, "custody")
    db.commit()
    return FileResponse(
        p,
        media_type="application/octet-stream",
        filename=r.name,
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"},
    )


@app.get("/api/records/{id}/hex")
def hex_view(
    id: str, offset: int = 0, length: int = 256, u=Depends(current), db=Depends(getdb)
):
    r = record_access(db, u, id)
    p = stored(r)
    if offset < 0 or offset > p.stat().st_size or length < 1 or length > 4096:
        raise HTTPException(422, "Invalid byte range")
    with open(p, "rb") as f:
        f.seek(offset)
        b = f.read(length)
    audit(
        db,
        u,
        f"Read-only byte inspection offset={offset} length={len(b)}",
        r.case_id,
        r.id,
        "custody",
    )
    db.commit()
    from .forensics import SIGNATURES

    return {
        "offset": offset,
        "size": p.stat().st_size,
        "hex": b.hex(),
        "ascii": "".join(chr(x) if 32 <= x < 127 else "." for x in b),
        "signature": next(
            (k for k, (head, _) in SIGNATURES.items() if b.startswith(head)), "Unknown"
        ),
    }


@app.get("/api/records/{id}/search")
def byte_search(
    id: str,
    query: str,
    mode: str = "text",
    start: int = 0,
    u=Depends(current),
    db=Depends(getdb),
):
    r = record_access(db, u, id)
    p = stored(r)
    try:
        needle = bytes.fromhex(query) if mode == "hex" else query.encode()
    except ValueError:
        raise HTTPException(422, "Invalid hex query")
    if not needle or len(needle) > 256 or start < 0:
        raise HTTPException(422, "Search must contain 1–256 bytes")
    end = min(p.stat().st_size, start + 16 * CHUNK)
    cursor = start
    found = None
    tail = b""
    with open(p, "rb") as f:
        f.seek(start)
        while cursor < end:
            block = f.read(min(CHUNK, end - cursor))
            combined = tail + block
            at = combined.find(needle)
            if at >= 0:
                found = cursor - len(tail) + at
                break
            tail = combined[-(len(needle) - 1) :] if len(needle) > 1 else b""
            cursor += len(block)
    audit(db, u, f"Byte search from {start}", r.case_id, r.id, "custody")
    db.commit()
    return {
        "offset": found,
        "scope_end": end,
        "scope_note": "Search limited to 16 MiB per request",
    }


class Note(BaseModel):
    case_id: str
    name: str = Field(min_length=1, max_length=10000)
    kind: str = "note"
    record_id: str | None = None


@app.post("/api/notes")
def note(d: Note, u=Depends(current), db=Depends(getdb)):
    writer(u)
    case_access(db, u, d.case_id)
    if d.kind == "custody":
        if not d.record_id:
            raise HTTPException(422, "Select evidence")
        r = record_access(db, u, d.record_id)
        if r.case_id != d.case_id:
            raise HTTPException(422, "Case mismatch")
        audit(db, u, d.name, d.case_id, d.record_id, "custody")
    elif d.kind == "note":
        db.add(Record(id=uid(), kind="note", case_id=d.case_id, name=d.name))
        audit(db, u, "Added investigation note", d.case_id)
    else:
        raise HTTPException(422, "Invalid note type")
    db.commit()
    return {"ok": True}


@app.get("/api/logs")
def logs(
    case_id: str = "",
    kind: str = "",
    offset: int = 0,
    limit: int = 100,
    u=Depends(current),
    db=Depends(getdb),
):
    s = select(Log)
    if case_id:
        case_access(db, u, case_id)
        s = s.where(Log.case_id == case_id)
    else:
        admin(u)
    if kind:
        s = s.where(Log.kind == kind)
    return [
        serialize(l)
        for l in db.scalars(
            s.order_by(Log.created.desc())
            .offset(max(0, offset))
            .limit(min(max(1, limit), 200))
        )
    ]


@app.get("/api/timeline")
def timeline(
    case_id: str,
    q: str = "",
    start: str = "",
    end: str = "",
    offset: int = 0,
    u=Depends(current),
    db=Depends(getdb),
):
    from datetime import datetime, timezone

    case_access(db, u, case_id)
    rows = [
        {
            "id": l.id,
            "time": l.created,
            "type": l.kind,
            "name": l.action,
            "actor": l.actor_id,
        }
        for l in db.scalars(select(Log).where(Log.case_id == case_id))
    ]
    for r in db.scalars(
        select(Record).where(Record.case_id == case_id, Record.kind == "file")
    ):
        for k, label in [
            ("crtime", "Created"),
            ("mtime", "Modified"),
            ("atime", "Accessed"),
            ("ctime", "Metadata changed"),
        ]:
            value = r.details.get(k)
            if value:
                try:
                    rows.append(
                        {
                            "id": r.id + k,
                            "time": datetime.fromtimestamp(
                                value, timezone.utc
                            ).isoformat(),
                            "type": label,
                            "name": r.details["full_path"],
                            "source_epoch": value,
                        }
                    )
                except (ValueError, OverflowError, OSError):
                    pass
    rows = [
        r
        for r in rows
        if q.lower() in (r["name"] + " " + r["type"]).lower()
        and (not start or r["time"] >= start)
        and (not end or r["time"] <= end + "T23:59:59Z")
    ]
    rows.sort(key=lambda x: x["time"], reverse=True)
    return {
        "total": len(rows),
        "items": rows[max(0, offset) : max(0, offset) + 100],
        "timezone": "UTC",
    }


class ReportInput(BaseModel):
    case_id: str
    kind: str = "investigation"
    format: str = "pdf"


@app.post("/api/reports")
def report(d: ReportInput, u=Depends(current), db=Depends(getdb)):
    writer(u)
    c = case_access(db, u, d.case_id)
    if d.kind not in REPORT_TYPES or d.format not in ("pdf", "csv"):
        raise HTTPException(422, "Unsupported report type")
    rs = list(db.scalars(select(Record).where(Record.case_id == c.id)))
    ls = list(db.scalars(select(Log).where(Log.case_id == c.id).order_by(Log.created)))
    id = uid()
    path = ROOT / "reports" / (id + "." + d.format)
    generate(path, c, u, d.kind, d.format, rs, ls)
    r = Record(
        id=id,
        kind="report",
        case_id=c.id,
        name=d.kind + "-report." + d.format,
        path=str(path),
        size=path.stat().st_size,
        sha256=hashes(path)["sha256"],
        details={"report_type": d.kind},
    )
    db.add(r)
    db.flush()
    audit(db, u, "Generated " + d.kind + " report", c.id, r.id, "custody")
    db.commit()
    return serialize(r)


@app.get("/api/dashboard")
def dashboard(u=Depends(current), db=Depends(getdb)):
    cs = list(
        db.scalars(
            select(Case)
            if u.role in ADMIN
            else select(Case).where(Case.owner_id == u.id)
        )
    )
    ids = [c.id for c in cs]
    counts = dict(
        db.execute(
            select(Record.kind, func.count())
            .where(Record.case_id.in_(ids))
            .group_by(Record.kind)
        ).all()
    )
    deleted = db.scalar(
        select(func.count())
        .select_from(Record)
        .where(
            Record.case_id.in_(ids), Record.kind == "file", Record.status == "Deleted"
        )
    )
    verified = db.scalar(
        select(func.count())
        .select_from(Record)
        .where(
            Record.case_id.in_(ids), Record.kind == "hash", Record.status == "Verified"
        )
    )
    analyzed = db.scalar(
        select(func.count())
        .select_from(Record)
        .where(
            Record.case_id.in_(ids), Record.kind == "image", Record.status == "Analyzed"
        )
    )
    types = defaultdict(int)
    for r in db.scalars(
        select(Record).where(Record.case_id.in_(ids), Record.kind == "file")
    ):
        types[Path(r.name).suffix.lower() or "No extension"] += 1
    activity = list(
        db.scalars(
            select(Log)
            .where(Log.case_id.in_(ids))
            .order_by(Log.created.desc())
            .limit(8)
        )
    )
    recent = list(
        db.scalars(
            select(Record)
            .where(Record.case_id.in_(ids), Record.kind == "evidence")
            .order_by(Record.created.desc())
            .limit(5)
        )
    )
    return {
        "metrics": {
            "Total cases": len(cs),
            "Active investigations": sum(
                c.status in ("Open", "In Progress", "Under Review") for c in cs
            ),
            "Images analyzed": analyzed,
            "Files discovered": counts.get("file", 0),
            "Deleted files": deleted,
            "Files extracted": counts.get("recovered", 0),
            "Evidence items": counts.get("evidence", 0),
            "Integrity verified": verified,
        },
        "types": [{"name": k, "value": v} for k, v in types.items()],
        "activity": [serialize(a) for a in activity],
        "evidence": [serialize(e) for e in recent],
        "cases": [serialize(c) for c in cs],
    }


@app.get("/api/users")
def users(q: str = "", u=Depends(current), db=Depends(getdb)):
    admin(u)
    return [
        serialize(x)
        for x in db.scalars(
            select(User)
            .where(or_(User.email.ilike("%" + q + "%"), User.name.ilike("%" + q + "%")))
            .limit(100)
        )
    ]


class Staff(Credentials):
    role: str = "INVESTIGATOR"


@app.post("/api/users")
def create_user(d: Staff, u=Depends(current), db=Depends(getdb)):
    if u.role != "SUPER_ADMIN":
        raise HTTPException(403, "Super administrator required")
    if d.role not in ("SUPER_ADMIN", "FORENSIC_MANAGER", "INVESTIGATOR", "VIEWER"):
        raise HTTPException(422, "Invalid role")
    em = email(d.email)
    if db.scalar(select(User).where(User.email == em)):
        raise HTTPException(409, "Email already registered")
    n = User(
        id=uid(), email=em, name=d.name or em, password=ph.hash(d.password), role=d.role
    )
    db.add(n)
    audit(db, u, "Created staff " + em)
    db.commit()
    return serialize(n)


class UserEdit(BaseModel):
    name: str = Field(max_length=120)
    role: str
    active: bool = True
    revoke: bool = False


@app.patch("/api/users/{id}")
def update_user(id: str, d: UserEdit, u=Depends(current), db=Depends(getdb)):
    if u.role != "SUPER_ADMIN":
        raise HTTPException(403, "Super administrator required")
    n = db.get(User, id)
    if not n:
        raise HTTPException(404, "User not found")
    if d.role not in ("SUPER_ADMIN", "FORENSIC_MANAGER", "INVESTIGATOR", "VIEWER"):
        raise HTTPException(422, "Invalid role")
    if id == u.id and (not d.active or d.role != "SUPER_ADMIN"):
        raise HTTPException(409, "Cannot remove your own administrator access")
    n.name = d.name
    n.role = d.role
    n.active = d.active
    if d.revoke or not d.active:
        db.execute(delete(LoginSession).where(LoginSession.user_id == id))
    audit(db, u, "Updated user " + n.email)
    db.commit()
    return serialize(n)


@app.post("/api/users/{id}/reset-ticket")
def reset_ticket(id: str, u=Depends(current), db=Depends(getdb)):
    if u.role != "SUPER_ADMIN":
        raise HTTPException(403, "Super administrator required")
    n = db.get(User, id)
    if not n or not n.active:
        raise HTTPException(404, "Active user not found")
    token = secrets.token_urlsafe(32)
    db.add(Reset(token=digest(token), user_id=id, expires=int(time.time() + 900)))
    audit(db, u, "Issued 15-minute password reset ticket for " + n.email)
    db.commit()
    return {
        "token": token,
        "expires_in_seconds": 900,
        "message": "Deliver this ticket securely to the account owner. It can be used once at /auth/reset.",
    }


@app.get("/api/health")
def health(u=Depends(current), db=Depends(getdb)):
    admin(u)
    import importlib.util, sys

    db.execute(select(1))
    return {
        "database": "connected",
        "environment": "development" if DEV else "production",
        "python": sys.version.split()[0],
        "pytsk3": bool(importlib.util.find_spec("pytsk3")),
        "pyewf": bool(importlib.util.find_spec("pyewf")),
        "queue": "Redis / RQ"
        if os.environ.get("REDIS_URL")
        else "Development single-thread worker",
        "storage_bytes": sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file()),
        "upload_limit": MAX_UPLOAD,
        "storage_quota": QUOTA,
    }


@app.middleware("http")
async def security_headers(req, call_next):
    origin = req.headers.get("origin")
    if (
        req.method not in ("GET", "HEAD", "OPTIONS")
        and origin
        and origin
        not in os.environ.get(
            "ALLOWED_ORIGINS",
            "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5174,http://127.0.0.1:8001",
        ).split(",")
    ):
        return Response("Origin forbidden", status_code=403)
    res = await call_next(req)
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["X-Frame-Options"] = "DENY"
    res.headers["Referrer-Policy"] = "same-origin"
    return res
