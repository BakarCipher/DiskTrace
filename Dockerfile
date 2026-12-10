FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends build-essential libewf-dev libtsk-dev sleuthkit libimage-exiftool-perl libmagic1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && pip install --no-cache-dir libewf-python python-magic
COPY backend backend
COPY migrations migrations
COPY alembic.ini .
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn backend.main:app --host 0.0.0.0 --port 8000"]
