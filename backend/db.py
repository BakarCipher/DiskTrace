import os
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy import (
    create_engine,
    String,
    Text,
    Integer,
    BigInteger,
    ForeignKey,
    JSON,
    Boolean,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

ROOT = Path(os.environ.get("STORAGE_ROOT", "data")).resolve()
ROOT.mkdir(parents=True, exist_ok=True)
for folder in ("originals", "working", "recovered", "reports"):
    (ROOT / folder).mkdir(exist_ok=True)
DEV = os.environ.get("APP_ENV") == "development"
URL = os.environ.get("DATABASE_URL", f"sqlite:///{ROOT / 'disktrace.db'}")
engine = create_engine(
    URL,
    **(
        {"connect_args": {"check_same_thread": False}}
        if URL.startswith("sqlite")
        else {}
    ),
)
if URL.startswith("sqlite"):
    from sqlalchemy import event

    @event.listens_for(engine, "connect")
    def sqlite_fk(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


Session = sessionmaker(engine, expire_on_commit=False)


def now():
    return datetime.now(timezone.utc).isoformat()


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    password: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(30), default="INVESTIGATOR")
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class LoginSession(Base):
    __tablename__ = "sessions"
    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    csrf: Mapped[str] = mapped_column(String(64))
    expires: Mapped[int] = mapped_column(Integer)


class Reset(Base):
    __tablename__ = "password_resets"
    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    expires: Mapped[int] = mapped_column(Integer)


class Case(Base):
    __tablename__ = "cases"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    objectives: Mapped[str] = mapped_column(Text, default="")
    priority: Mapped[str] = mapped_column(String(20), default="Medium")
    status: Mapped[str] = mapped_column(String(30), default="Open", index=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    created: Mapped[str] = mapped_column(String(40), default=now)


class Record(Base):
    """Case-scoped typed artifacts. JSON stores versionable forensic attributes."""

    __tablename__ = "records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    kind: Mapped[str] = mapped_column(String(40), index=True)
    case_id: Mapped[str] = mapped_column(ForeignKey("cases.id"), index=True)
    parent_id: Mapped[str | None] = mapped_column(
        ForeignKey("records.id"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(Text)
    path: Mapped[str | None] = mapped_column(Text, nullable=True)
    size: Mapped[int] = mapped_column(BigInteger, default=0)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Available", index=True)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created: Mapped[str] = mapped_column(String(40), default=now)


class Log(Base):
    __tablename__ = "logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    kind: Mapped[str] = mapped_column(String(20), index=True)
    case_id: Mapped[str | None] = mapped_column(
        ForeignKey("cases.id"), nullable=True, index=True
    )
    record_id: Mapped[str | None] = mapped_column(
        ForeignKey("records.id"), nullable=True, index=True
    )
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(Text)
    created: Mapped[str] = mapped_column(String(40), default=now)


def serialize(row):
    return {
        c.name: getattr(row, c.name)
        for c in row.__table__.columns
        if c.name not in ("password", "path", "token")
    }
