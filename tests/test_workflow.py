import os, tempfile, time, hashlib, io, secrets, uuid
from pathlib import Path

os.environ["APP_ENV"] = "development"
Path("test-results").mkdir(exist_ok=True)
os.environ["STORAGE_ROOT"] = tempfile.mkdtemp(
    prefix="disktrace-tests-", dir="test-results"
)
os.environ["DATABASE_URL"] = "sqlite:///" + str(
    Path(os.environ["STORAGE_ROOT"]) / "test.db"
)
from fastapi.testclient import TestClient
from backend.main import app
from backend.db import Session, Record, User, Case
from sqlalchemy import select
from argon2 import PasswordHasher
from .make_image import make_image, LIVE, DELETED
from PIL import Image


ADMIN_EMAIL = "admin@example.test"
ADMIN_PASSWORD = secrets.token_urlsafe(20)


def login(c, email=ADMIN_EMAIL, password=ADMIN_PASSWORD):
    r = c.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    c.headers["X-CSRF-Token"] = r.json()["csrf"]
    return r.json()["user"]


def wait_job(c, id):
    for _ in range(200):
        with Session() as db:
            r = db.get(Record, id)
            if r.status in ("Completed", "Failed", "Canceled"):
                return r
        time.sleep(0.05)
    raise AssertionError("Background job did not complete")


def test_end_to_end():
    with TestClient(app) as c:
        with Session() as db:
            db.add(
                User(
                    id=str(uuid.uuid4()),
                    email=ADMIN_EMAIL,
                    name="Test Administrator",
                    password=PasswordHasher().hash(ADMIN_PASSWORD),
                    role="SUPER_ADMIN",
                )
            )
            db.commit()
        user = login(c)
        # CSRF and origin rejection
        token = c.headers.pop("X-CSRF-Token")
        assert c.post("/api/cases", json={"title": "No CSRF"}).status_code == 403
        c.headers["X-CSRF-Token"] = token
        assert (
            c.post(
                "/api/cases",
                json={"title": "No origin"},
                headers={"Origin": "https://attacker.invalid"},
            ).status_code
            == 403
        )
        case = c.post(
            "/api/cases",
            json={
                "title": "Controlled FAT32 investigation",
                "objectives": "Verify deleted content against known SHA-256",
            },
        )
        assert case.status_code == 200, case.text
        cid = case.json()["id"]
        image = make_image(Path(os.environ["STORAGE_ROOT"]) / "fixture.img")
        with open(image, "rb") as f:
            r = c.post(
                "/api/upload",
                data={"case_id": cid, "kind": "image"},
                files={"file": ("controlled.img", f, "application/octet-stream")},
            )
        assert r.status_code == 200, r.text
        disk = r.json()
        iid = disk["id"]
        assert disk["sha256"] == hashlib.sha256(image.read_bytes()).hexdigest()
        bad = c.post(
            "/api/upload",
            data={"case_id": cid, "kind": "image"},
            files={"file": ("fake.e01", b"not an EWF container")},
        )
        assert bad.status_code == 415
        job = c.post(f"/api/images/{iid}/jobs", json={"operation": "analyze"})
        assert job.status_code == 200, job.text
        finished = wait_job(c, job.json()["id"])
        assert finished.status == "Completed", finished.details
        entries = c.get("/api/records", params={"case_id": cid, "kind": "file"}).json()[
            "items"
        ]
        assert any(r["name"] == "LIVE.TXT" for r in entries), entries
        deleted = next(
            r for r in entries if r["details"]["deleted"] and "ELETED" in r["name"]
        )
        r = c.post(
            "/api/files/" + deleted["id"] + "/extract",
            json={"reason": "Controlled recovery verification"},
        )
        assert r.status_code == 200, r.text
        recovered = r.json()
        assert recovered["sha256"] == hashlib.sha256(DELETED).hexdigest()
        content = c.get(
            "/api/records/" + recovered["id"] + "/download",
            params={"reason": "Hash verification"},
        )
        assert content.content == DELETED
        e = c.post(
            "/api/records/" + recovered["id"] + "/bookmark",
            json={"reason": "Known deleted fixture evidence"},
        )
        assert e.status_code == 200
        evid = e.json()["id"]
        r = c.post(
            f"/api/records/{evid}/verify",
            json={
                "algorithm": "sha256",
                "expected": hashlib.sha256(DELETED).hexdigest(),
            },
        )
        assert r.json()["status"] == "Verified"
        r = c.post(
            f"/api/records/{evid}/verify",
            json={"algorithm": "sha256", "expected": "0" * 64},
        )
        assert r.json()["status"] == "Mismatch"
        h = c.get(f"/api/records/{evid}/hex").json()
        assert bytes.fromhex(h["hex"]) == DELETED
        assert (
            c.get(f"/api/records/{evid}/search", params={"query": "deleted"}).json()[
                "offset"
            ]
            == 13
        )
        assert (
            c.get(f"/api/records/{evid}/hex", params={"length": 999999}).status_code
            == 422
        )
        im = Image.new("RGB", (12, 8), "green")
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        png = buf.getvalue()
        meta = c.post(
            "/api/upload",
            data={"case_id": cid, "kind": "metadata"},
            files={"file": ("sample.png", png)},
        )
        assert meta.status_code == 200, meta.text
        assert meta.json()["details"]["dimensions"] == [12, 8]
        # Actual signature carving from an uploaded raw blob with known PNG bytes
        cr = c.post(
            "/api/upload",
            data={"case_id": cid, "kind": "image"},
            files={"file": ("signatures.raw", b"\0" * 1024 + png + b"\0" * 512)},
        ).json()
        job = c.post(
            "/api/images/" + cr["id"] + "/jobs",
            json={"operation": "carve", "length": 2048},
        ).json()
        assert wait_job(c, job["id"]).status == "Completed"
        carved = c.get(
            "/api/records", params={"case_id": cid, "kind": "carved"}
        ).json()["items"]
        assert any(
            r["sha256"] == hashlib.sha256(png).hexdigest() and r["details"]["validated"]
            for r in carved
        )
        custody = c.post(
            "/api/notes",
            json={
                "case_id": cid,
                "kind": "custody",
                "record_id": evid,
                "name": "Transferred to test investigator for examination",
            },
        )
        assert custody.status_code == 200
        logs = c.get("/api/logs", params={"case_id": cid, "kind": "custody"}).json()
        assert any("Transferred" in l["action"] for l in logs)
        assert c.get("/api/timeline", params={"case_id": cid}).json()["total"] > 0
        for kind in (
            "investigation",
            "disk",
            "recovery",
            "metadata",
            "integrity",
            "custody",
            "timeline",
        ):
            for fmt in ("pdf", "csv"):
                r = c.post(
                    "/api/reports", json={"case_id": cid, "kind": kind, "format": fmt}
                )
                assert r.status_code == 200, r.text
                data = c.get(
                    "/api/records/" + r.json()["id"] + "/download",
                    params={"reason": "Report verification"},
                ).content
                assert data.startswith(b"%PDF") if fmt == "pdf" else len(data) > 5
        metrics = c.get("/api/dashboard").json()["metrics"]
        assert metrics["Images analyzed"] == 1 and metrics["Files extracted"] == 1
        # Staff, case-level isolation, read-only roles, session revocation
        r = c.post(
            "/api/users",
            json={
                "email": "viewer@example.test",
                "password": "ViewerPassword1!",
                "name": "Viewer",
                "role": "VIEWER",
            },
        )
        assert r.status_code == 200
        viewer = r.json()
        c.post("/api/auth/logout", json={})
        login(c, "viewer@example.test", "ViewerPassword1!")
        assert c.get("/api/records", params={"case_id": cid}).status_code == 404
        assert c.post("/api/cases", json={"title": "Unauthorized"}).status_code == 403
        assert c.get("/api/users").status_code == 403
        c.post("/api/auth/logout", json={})
        login(c)
        c.patch(
            "/api/cases/" + cid,
            json={"title": "Controlled FAT32 investigation", "owner_id": viewer["id"]},
        )
        c.post("/api/auth/logout", json={})
        login(c, "viewer@example.test", "ViewerPassword1!")
        assert c.get("/api/records", params={"case_id": cid}).status_code == 200
        assert c.post(f"/api/records/{evid}/verify", json={}).status_code == 403
        c.post("/api/auth/logout", json={})
        login(c)
        assert (
            c.patch(
                "/api/users/" + viewer["id"],
                json={
                    "name": "Viewer",
                    "role": "VIEWER",
                    "active": False,
                    "revoke": True,
                },
            ).status_code
            == 200
        )
        r = c.post(
            "/api/auth/register",
            json={
                "email": "new@example.test",
                "password": "NewPassword123!",
                "name": "New investigator",
            },
        )
        assert r.status_code == 200
        with Session() as db:
            account_id = db.scalar(select(User.id).where(User.email == "new@example.test"))
        with TestClient(app) as anonymous:
            known = anonymous.post("/api/auth/forgot", json={"email": "new@example.test"})
            unknown = anonymous.post("/api/auth/forgot", json={"email": "absent@example.test"})
            assert known.status_code == unknown.status_code == 200
            assert known.json() == unknown.json()
            assert set(known.json()) == {"message"}
            assert anonymous.post(f"/api/users/{account_id}/reset-ticket").status_code == 401
        ticket = c.post(f"/api/users/{account_id}/reset-ticket")
        assert ticket.status_code == 200, ticket.text
        reset = ticket.json()["token"]
        assert (
            c.post(
                "/api/auth/reset",
                json={"token": reset, "password": "ChangedPassword123!"},
            ).status_code
            == 200
        )
        assert (
            c.post(
                "/api/auth/reset",
                json={"token": reset, "password": "ChangedPassword123!"},
            ).status_code
            == 400
        )
        assert c.get("/api/health").json()["pytsk3"]
        assert hashlib.sha256(image.read_bytes()).hexdigest() == disk["sha256"]
        with Session() as db:
            assert db.get(Case, cid) and db.get(Record, evid)


def test_unsupported_image_is_explicit():
    from backend.forensics import analyze

    p = Path(os.environ["STORAGE_ROOT"]) / "unsupported.img"
    p.write_bytes(b"\0" * 4096)
    import pytest

    with pytest.raises(RuntimeError, match="No supported filesystem"):
        analyze(p, lambda *args: None, lambda: False)


def test_real_mbr_partition_detection():
    import struct
    from backend.forensics import analyze

    root = Path(os.environ["STORAGE_ROOT"])
    source = make_image(root / "partition-fs.img")
    disk = root / "partition-disk.img"
    mbr = bytearray(512)
    mbr[446 + 4] = 0x0C
    struct.pack_into("<II", mbr, 446 + 8, 2048, 70000)
    mbr[510:] = b"\x55\xaa"
    with open(disk, "wb") as out:
        out.write(mbr)
        out.seek(2048 * 512)
        with open(source, "rb") as src:
            while chunk := src.read(1048576):
                out.write(chunk)
    rows = []
    result = analyze(disk, lambda *args: rows.append(args), lambda: False)
    assert result["partitions"] == 1
    assert any(
        kind == "partition"
        and details["offset"] == 1048576
        and details["filesystem"] == "FAT32"
        for kind, name, details in rows
    )
    assert any(kind == "file" and name == "LIVE.TXT" for kind, name, details in rows)
