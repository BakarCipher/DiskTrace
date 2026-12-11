# BakarCipher DiskTrace

DiskTrace is a local digital forensics workspace for examining authorized disk images. It reads source images through The Sleuth Kit and stores recovered files, findings, and reports separately.

**Created by [BakarCipher](https://www.linkedin.com/in/bakarcipher/)**
## 🖥️ Application Preview

![BakarCipher DiskTrace Application Preview](./application-preview.png)

**BakarCipher DiskTrace — Digital Forensics and Disk Investigation Platform**

---



## Features

- Manage investigation cases, investigator assignments, evidence, and notes.
- Hash and analyze RAW, DD, and IMG images, inspect partitions and filesystem entries, and extract available deleted-file content.
- Carve bounded image ranges for candidate files, inspect bytes and metadata, search text or hex, and compare known hashes.
- Record custody events and activity, reconstruct source timestamp timelines, and export seven report categories as PDF or CSV.
- Manage staff, sessions, and role-based case access. Super administrators can issue single-use password reset tickets.

## Technology and layout

| Location | Purpose |
| --- | --- |
| `src/` | React, TypeScript, Vite, Tailwind CSS, TanStack Query, and Recharts |
| `backend/` | FastAPI, SQLAlchemy, Argon2, pytsk3 / The Sleuth Kit, Pillow, and ReportLab |
| `migrations/` | Alembic schema migrations |
| `tests/` | pytest workflow tests and synthetic FAT32/MBR fixtures |
| `compose.yaml` | PostgreSQL, Redis, API, and RQ worker with shared artifact storage |

Local development uses SQLite and an in-process job worker by default. PostgreSQL and Redis/RQ are available through configuration.

## Install and run on Windows

Use Node.js 20.19+ or 22.12+ and Python with a compatible pytsk3 installation. The Windows workflow was tested with Python 3.14.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
npm ci
.\start-dev.ps1
```

In a second terminal, run `npm run dev` and open the URL Vite prints, typically [http://127.0.0.1:5173](http://127.0.0.1:5173). The launcher applies migrations and serves FastAPI on loopback port 8001. The API documentation is at [http://127.0.0.1:8001/docs](http://127.0.0.1:8001/docs).

Register through the browser to create an investigator account. To provision a super administrator, run the following from the repository root after migration, with the same storage and database settings as the API.

```powershell
.\.venv\Scripts\python -m backend.admin
```

The command prompts privately for the administrator password. For an installation that previously used the bundled development administrator, create a new administrator and deactivate the old account through **User Management**, revoking its sessions. Password reset tickets are issued through **User Management** and entered on the reset screen. Email delivery is unavailable.

## Configuration and Docker

Use `.env.example` as the configuration reference. Set environment variables in the shell for native runs. Copy the example to an ignored `.env` file for Compose and set a private `POSTGRES_PASSWORD`. Use a URL-safe value because Compose interpolates it into the database URL.

| Variable | Purpose |
| --- | --- |
| `APP_ENV` | Local development mode enables HTTP cookies and the in-process worker. |
| `DATABASE_URL` | Defaults to SQLite under `STORAGE_ROOT`. Set a private connection URL for PostgreSQL. |
| `REDIS_URL` | Configures Redis/RQ for the API and worker. Required for dispatch outside development. |
| `STORAGE_ROOT` | Defaults to `data`. The API and a separate worker must share this directory. |
| `ALLOWED_ORIGINS` | Comma-separated browser origins. Match the actual frontend URL. |
| `MAX_UPLOAD_BYTES` | Defaults to 2 GiB per upload. |
| `STORAGE_QUOTA_BYTES` | Defaults to 20 GiB of stored artifacts. |
| `MAX_EXTRACT_BYTES` | Defaults to 256 MiB per extracted file. |
| `MAX_FILE_ENTRIES` | Defaults to 100,000 inventory entries. |

For local Docker development, set `APP_ENV=development` and the database password in `.env`, then run `docker compose up --build`. Run the frontend locally with `npm ci` and `npm run dev`. To provision an administrator in this setup, run `docker compose exec api python -m backend.admin` after the API starts. Outside local development, serve the application through HTTPS and use secure cookies.

## Investigation workflow

1. Create a case and upload an authorized RAW, DD, or IMG image.
2. Record and verify its SHA-256, then start background analysis.
3. Review the partition map and filesystem entries. Extract available deleted-file content or carve a bounded range.
4. Inspect recovered bytes and metadata. Collect relevant artifacts, record custody events, and export the case reports.

The synthetic workflow covers FAT32 and MBR. Other filesystem support depends on the installed Sleuth Kit. E01 requires optional pyewf/libewf and a complete single-segment image. ExifTool and python-magic/libmagic extend metadata and file-type detection when installed. Docker, PostgreSQL, Redis/RQ, and E01 were outside the release verification on this host.

Recovery completeness measures the bytes retrieved. Verify interpretation against the source evidence. Carving reports candidate files within a bounded range. The software opens source images read-only during analysis. Use a hardware write blocker where the acquisition process requires one.

## Verification

```powershell
.\.venv\Scripts\python -m pytest -q tests
npm run build
```

Tests create synthetic images and an isolated SQLite database in the ignored `test-results/` directory.
