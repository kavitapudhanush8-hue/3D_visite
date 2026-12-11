# Deployment Guide

## 1. Environment Configuration
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set a strong random `SECRET_KEY` (at least 48 random characters), `POSTGRES_PASSWORD`, and explicit `CORS_ORIGINS` for your production domain.
3. Never commit `.env` to version control.

## 2. Docker Compose (Recommended Production-Style Stack)
Ensure Docker and Docker Compose are installed, then run:
```bash
docker compose up --build -d
```
Services started:
- `db`: PostgreSQL 16 with persistent volume `pg_data` and health check.
- `backend`: FastAPI + Uvicorn on port `8000` (health check at `/api/health`), running as non-root `appuser`.
- `frontend`: Multi-stage Vite production build served by Nginx on port `8080`.

Terminate TLS (HTTPS) in front of Nginx/Uvicorn via a reverse proxy (Caddy, Traefik, or cloud load balancer) in production.

## 3. Manual Local Development (Windows PowerShell)
- Frontend:
  ```powershell
  npm install
  npm run dev
  ```
- Backend:
  ```powershell
  python -m venv backend\.venv
  backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
  cd backend
  .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
  ```

## 4. Backup & Recovery
- For PostgreSQL (`docker-compose.yml`), schedule regular logical backups with `pg_dump -U vehiclexray vehiclexray > backup.sql` and store encrypted backups off-host.
