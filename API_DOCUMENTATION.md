# API Documentation

Base prefix: `/api`

## Health
- `GET /api/health` — Returns `{ "status": "ok", "service": "vehicle-xray-backend" }`.

## Authentication
- `POST /api/auth/register` — Body: `{ email, username, password (min 8) }`. Returns `201` `{ access_token, token_type, user }`.
- `POST /api/auth/login` — Body: `{ email, password }`. Returns `200` `{ access_token, token_type, user }` or `401`.
- `POST /api/auth/logout` — Requires `Authorization: Bearer <token>`. Revokes token `jti`.
- `GET /api/auth/me` — Requires `Authorization: Bearer <token>`. Returns current user profile.

## Vehicles & Components
- `GET /api/vehicles?category=&sub_category=&year=&fuel_type=&q=&model_available=&sort_by=model&sort_dir=asc&limit=50&offset=0` — Filtered, sorted, and paginated vehicle catalog returning category, subtype, fuel type, `model_available`, `accuracy`, and structured 6-section `specs`.
- `GET /api/vehicles/{vehicle_id}` — Single vehicle summary (`404` if missing).
- `GET /api/vehicles/{vehicle_id}/details` — Full normalized vehicle details (`vehicle`, `variants`, `assemblies`, `references`, `components`).
- `GET /api/vehicles/{vehicle_id}/assemblies` — Ordered assembly hierarchy for a vehicle.
- `GET /api/vehicles/{vehicle_id}/parts` — Component list for a vehicle (including `mesh_names`, `working_principle`, `physical_position`, `maintenance_info`, `common_failures`, `safety_precautions`, `explode_offset`).
- `GET /api/parts/{part_id}` — Single component record by numeric ID.
- `GET /api/parts/{part_id}/related` — Connected/related components for that part.

## AI Component Assistant
- `POST /api/assistant/ask` — Body: `{ vehicle_id, part_id, question }`.
  Returns `{ answer, confidence ("supported" | "insufficient_evidence" | "illustrative_only"), sources, disclaimer }`.
  Enforces vehicle scoping, prompt-injection defense, and unverified-spec refusal.

## Computer Vision Upload
- `POST /api/vision/analyze` — `multipart/form-data` with `file` (JPEG/PNG/WebP, <= 5 MB).
  Validates extension, MIME type, magic bytes, and Pillow decoding; deletes temp file immediately after analysis.

## User Inspection Sessions
- `GET /api/users/me/sessions` — Requires Bearer token. Lists only the authenticated user's saved sessions.
- `POST /api/users/me/sessions` — Requires Bearer token. Saves a snapshot `{ title, vehicle_id, selected_part_id, visual_mode, exploded, notes }`.
- `DELETE /api/users/me/sessions/{session_id}` — Requires Bearer token. Deletes only if owned by the authenticated user (`404` otherwise).
