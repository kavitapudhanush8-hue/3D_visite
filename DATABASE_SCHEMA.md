# Database Schema

Defined via SQLAlchemy 2.0 ORM in `backend/app/models/db_models.py` (SQLite default for local dev, PostgreSQL for production).

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Registered accounts | `id`, `email` (unique), `username`, `password_hash` (Argon2id), `created_at` |
| `revoked_tokens` | Invalidated JWT IDs after logout | `id`, `jti` (unique), `expires_at` |
| `vehicles` | Supported motorcycles and cars | `id` (PK), `category`, `make`, `model`, `year`, `variant`, `accuracy`, `asset_url`, `asset_format` |
| `components` | Vehicle component catalog | `id`, `vehicle_id` (FK), `part_key`, `name`, `group_name`, `kind`, `parent_part_key`, `material`, `accuracy` |
| `documents` | Technical reference sources | `id` (PK), `vehicle_id` (FK), `title`, `section`, `source_type`, `verified` |
| `document_chunks` | Grounded RAG text passages | `id`, `document_id` (FK), `vehicle_id`, `part_key`, `page`, `content` |
| `assembly_steps` | Guided assembly sequence steps | `id`, `vehicle_id` (FK), `step_number`, `part_key`, `title`, `description`, `verified` |
| `inspection_sessions` | User-saved 3D workspace snapshots | `id`, `user_id` (FK), `title`, `vehicle_id`, `selected_part_id`, `visual_mode`, `exploded` |
| `ai_conversations` | Non-sensitive Q&A audit trail | `id`, `user_id` (FK nullable), `vehicle_id`, `part_key`, `question`, `answer`, `confidence` |

## Migrations
Alembic (`alembic>=1.14`) is included in `backend/requirements.txt`. Initial schema creation runs cleanly via SQLAlchemy metadata on startup (`Base.metadata.create_all`) and can be managed with `alembic revision --autogenerate` / `alembic upgrade head` when deploying schema changes to PostgreSQL.
