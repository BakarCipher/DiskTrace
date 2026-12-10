import os, uuid
from sqlalchemy import select
from .db import Session, Record, Log, ROOT
from .forensics import analyze, carve


def run_job(job_id):
    with Session() as db:
        job = db.get(Record, job_id)
        if not job or job.status == "Canceled":
            return
        image = db.get(Record, job.parent_id)
        job.status = "Running"
        db.commit()

        def canceled():
            db.refresh(job)
            return job.status == "Canceled"

        def emit(kind, name, details):
            db.add(
                Record(
                    id=str(uuid.uuid4()),
                    kind=kind,
                    case_id=job.case_id,
                    parent_id=image.id,
                    name=name,
                    size=details.get("size", 0),
                    status="Deleted" if details.get("deleted") else "Available",
                    details=details,
                )
            )
            db.commit()

        try:
            if job.details["operation"] == "analyze":
                result = analyze(image.path, emit, canceled)
                image.status = "Analyzed"
            else:
                result = {"candidates": 0}
                for c in carve(
                    image.path,
                    job.details["start"],
                    job.details["length"],
                    ROOT / "recovered",
                    canceled,
                ):
                    db.add(
                        Record(
                            id=str(uuid.uuid4()),
                            kind="carved",
                            case_id=job.case_id,
                            parent_id=image.id,
                            name=f"{c['format']} at 0x{c['offset']:X}",
                            path=c["path"],
                            size=c["size"],
                            sha256=c["sha256"],
                            status="Validated format"
                            if c["validated"]
                            else "Candidate",
                            details={k: v for k, v in c.items() if k != "path"},
                        )
                    )
                    db.commit()
                    result["candidates"] += 1
            if canceled():
                return
            job.status = "Completed"
            job.details = {**job.details, "result": result}
        except Exception as e:
            db.rollback()
            db.refresh(job)
            if job.status != "Canceled":
                job.status = "Failed"
            job.details = {**job.details, "error": str(e)[:1500]}
            if job.details["operation"] == "analyze":
                image.status = "Analysis incomplete"
        db.add(
            Log(
                id=str(uuid.uuid4()),
                kind="custody",
                case_id=job.case_id,
                record_id=image.id,
                actor_id=job.details["actor"],
                action=f"{job.details['operation']} {job.status}",
            )
        )
        db.commit()


def dispatch(job_id):
    if os.environ.get("REDIS_URL"):
        from redis import Redis
        from rq import Queue

        Queue(connection=Redis.from_url(os.environ["REDIS_URL"])).enqueue(
            run_job, job_id, job_timeout=3600
        )
    elif os.environ.get("APP_ENV") == "development":
        from concurrent.futures import ThreadPoolExecutor

        executor.submit(run_job, job_id)
    else:
        raise RuntimeError("REDIS_URL is required outside development")


from concurrent.futures import ThreadPoolExecutor

executor = ThreadPoolExecutor(max_workers=1)
