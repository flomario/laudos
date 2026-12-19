# Laudos

Open-source, self-hostable management system for veterinary diagnostic
imaging reports — radiology and ultrasonography of pets.

Independent imaging specialists and small veterinary clinics often depend on
expensive, closed proprietary software to produce standardized diagnostic
reports. Laudos offers an open alternative focused on productivity and
report standardization: structured patient/tutor/clinic records, reusable
report templates, image and DICOM attachments, and PDF generation, in a
system you can run on your own infrastructure.

## Features

- **Authentication and users** — JWT login with refresh tokens, forced
  password change on first login, temporary-password flow by e-mail, user
  types and per-clinic access control.
- **Multi-clinic management** — clinics, veterinarians (CRMV), tutors shared
  across clinics (unique CPF), animals, species and breeds with Excel
  import/export.
- **Diagnostic reports (laudos)** — exam types, reusable report templates
  with a rich-text editor, observations, and standardized report workflow.
- **Attachments** — image and DICOM upload with preview generation and WebP
  optimization, optional Google Drive storage.
- **PDF generation** of finalized reports (ReportLab).
- **Global search** across animals, tutors and reports.
- **Settings** stored in the database, including storage and Google Drive
  configuration.
- **Background jobs** with Celery/Redis and e-mail via SMTP.

## Tech stack

- **Backend:** Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL, Redis,
  Celery, Pydantic, ReportLab, Pillow, pydicom, openpyxl, Google Drive API.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router,
  TanStack Query, Zustand, Axios.
- **Deployment:** Docker, Nginx, Docker Compose (Swarm/Portainer + Traefik
  example in `docker-compose.prod.yml`).

## Getting started

### Prerequisites

- Python 3.11+, Node.js 20+, PostgreSQL and Redis
  (or Docker, see below).

### Backend

```bash
cd backend
cp .env.example .env   # edit the values, especially SECRET_KEY and JWT_SECRET_KEY
pip install -r requirements.txt
alembic upgrade head
python -m app.db.seed  # species/breeds and initial admin user
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000` (interactive docs at `/docs`).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The web app runs at `http://localhost:5173`.

### Docker

Build the backend and frontend images from their Dockerfiles and adapt
`docker-compose.prod.yml` to your environment (domain, network and volume
paths are placeholders such as `example.com`). Provide real secrets through
an `.env` file that is never committed.

## Configuration

All configuration is via environment variables; see `backend/.env.example`
for the full list (database, Redis/Celery, JWT, storage, optional Google
Drive, reCAPTCHA and SMTP). Never commit a real `.env` file or credentials.

Optional Google Drive storage: create your own OAuth client in Google Cloud
Console and provide `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GOOGLE_REFRESH_TOKEN` and `GOOGLE_FOLDER_ID` through the environment or
the in-app settings. See `docs/GOOGLE_DRIVE_CONFIG.md`.

## Roadmap

- Automated test coverage (backend and frontend) and CI.
- Hardened production defaults (secrets, CORS, initial admin provisioning).
- Demo seed data with fictional clinics, tutors and patients.
- Report template sharing and additional exam modalities.
- Documentation in English and Portuguese.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
For security issues, see [SECURITY.md](SECURITY.md).

## License

MIT — see [LICENSE](LICENSE).
