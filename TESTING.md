# Testing Guide

## Frontend Unit & 3D Logic Tests (Vitest + React Testing Library)
Run from the repository root:
```bash
npm run typecheck
npm test
npm run build
```
Covers:
- Procedural motorcycle (13 groups including `brakingSystem`) and car (12 groups) scene construction.
- Reversible X-Ray and Blueprint material application without material-cloning leaks.
- Non-accumulating exploded transforms and exact base-position restoration.
- Raycast `partId` resolution, GLB URL security validation, and single-fused-mesh detection.
- Zustand store mode transitions, search filtering, inspector synchronization, and BottomToolbar accessibility attributes.

## Backend API & Security Tests (Pytest)
Run from `backend/`:
```bash
backend\.venv\Scripts\python.exe -m pytest -v
```
Covers:
- Health check & security headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-Request-ID`).
- Argon2id password hashing, registration, login, token revocation on logout, and IDOR protection across users.
- Vehicles & parts pagination and relationship endpoints.
- Grounded RAG citations, prompt-injection rejection, and refusal of unverified torque/repair specs.
- Image upload magic-byte verification, SVG/payload rejection, and auth rate-limiting (`429`).

## End-to-End Browser Verification
Playwright is listed as the recommended E2E harness for full WebGL + backend user journeys against running dev/staging servers. Headless browser verification should be run in CI once both Vite and Uvicorn services are booted.
