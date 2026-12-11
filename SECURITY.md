# Security Policy & Audit Summary

## Implemented Controls

1. **Authentication & Passwords**
   - Passwords hashed with **Argon2id** (`argon2-cffi`). Plaintext passwords are never stored or logged.
   - JWT bearer tokens include a unique `jti` checked against `revoked_tokens` on every authenticated request; `/api/auth/logout` revokes active tokens.
   - Login failures return a generic `"Invalid email or password."` response to reduce account enumeration.
2. **Authorization & IDOR Prevention**
   - `/api/users/me/sessions*` enforces `InspectionSession.user_id == current_user.id`.
3. **API & Input Validation**
   - Strict Pydantic v2 schemas (`extra="forbid"`, bounded string lengths).
   - Sliding-window rate limiting on general API (`60/min`) and auth endpoints (`10/min`).
   - Explicit `CORS_ORIGINS` allowlist and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`).
   - Global exception handler suppresses stack traces and internal exceptions from HTTP responses.
4. **File Upload & 3D Asset Security**
   - Image uploads validate extension, MIME type, 5 MB size cap, binary magic bytes (`JPEG`/`PNG`/`WebP`), and Pillow image verification; temporary files are written with UUID filenames outside public static paths and deleted in `finally`.
   - GLB/glTF loader restricts asset URLs to relative/same-origin paths, blocks `..` traversal, enforces `.glb`/`.gltf` extensions, and checks a 50 MB size cap.
5. **AI / RAG Boundaries**
   - Retrieved passages are strictly scoped by `vehicle_id`.
   - Prompt-injection patterns (`ignore previous instructions`, `reveal system prompt`, etc.) and unverified specification requests (torque, clearances, wiring diagrams) are rejected/refused honestly.
   - Secrets and LLM keys remain backend-only via `.env` (never in `VITE_*`).

## Residual Risks & Limitations
- Rate limiting is currently in-memory per process; multi-worker production deployments should back rate limiting with Redis.
- Authentication uses Bearer tokens held in client memory rather than `HttpOnly` cookies; enabling `HttpOnly` cookie transport over HTTPS is recommended before public internet deployment.
- No automated SAST/DAST scanner (`bandit`, `pip-audit`, `npm audit`) has been run against external vulnerability feeds in an isolated CI pipeline yet; run `npm audit` and `pip-audit` in CI before production release.
