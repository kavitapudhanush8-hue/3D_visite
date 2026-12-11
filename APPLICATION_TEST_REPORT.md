# Vehicle X-Ray 3D Blueprint — Application Test Report

**Report Date:** 2026-12-09  
**Test Scope:** Full-stack execution, real Chrome browser automation (Playwright + SwiftShader WebGL), API/database integration, security verification, responsiveness, and bug-fix regression verification.

---

## A. Environment

- **Operating System:** Windows (`win32`)
- **Node.js / npm:** `v24.12.0` / `npm 11.6.2`
- **Python / venv:** `Python 3.13.3` (`backend/.venv`)
- **Frontend Stack:** React `18.3.1`, TypeScript `7.0.2`, Vite `6.4.6`, Three.js `0.170.0`, Zustand `5.1.0`, Lucide React `0.468.0`
- **Backend Stack:** FastAPI `0.166.0`, Uvicorn `0.56.0`, Pydantic `2.14.4`, SQLAlchemy `2.1.10`, Argon2-cffi `25.1.0`, PyJWT `2.15.1`, Pillow `11.3.0`
- **Database:** SQLite (`backend/vehicle_xray.db`) for local development; PostgreSQL 16 configured in `docker-compose.yml`
- **Browser Used:** Google Chrome (`channel: 'chrome'` via Playwright `@playwright/test`)
- **Live Services Started:**
  - Frontend Vite dev server: `http://localhost:5173/`
  - Backend FastAPI Uvicorn server: `http://127.0.0.1:8000`
- **Test Commands Executed:**
  - `npm run typecheck` (`tsc --noEmit`)
  - `npm test` (`vitest run`)
  - `npm run build` (`vite build`)
  - `npm run test:e2e` (`playwright test`)
  - `npm audit --omit=dev`
  - `backend\.venv\Scripts\python.exe -m pytest -v`

---

## B. Features Tested

| Feature | Status | Notes |
|---|---|---|
| Local Vite frontend startup | PASS | Running on `http://localhost:5173/` |
| Local FastAPI backend + SQLite seeding | PASS | Running on `http://127.0.0.1:8000`, health check `200 OK` |
| 3D Motorcycle model loading (13 groups) | PASS | Renders cleanly in Chrome WebGL; includes `brakingSystem` |
| 3D Car model switching (12 groups) | PASS | Switches cleanly to `proto-ev-coupe-v1` and back |
| Camera orbit, zoom, pan, and reset | PASS | HUD coordinates update on drag/wheel and reset to `[4.8, 3.1, 6.8]` after damping fix |
| Component tree search & empty state | PASS | Filters parts live; shows `"No components match..."` and clear button |
| 3D selection & tree synchronization | PASS | Tree clicks & inspector updates remain synchronized; canvas click raycasting runs without error |
| X-Ray mode & material restoration | PASS | Body panels fade transparently; repeated toggles restore exact base materials |
| Exploded view & transform restoration | PASS | Smooth interpolation; repeated toggles do not accumulate offsets; `Reset Model` restores base |
| Blueprint wireframe mode | PASS | Renders cyan technical wireframe and restores base materials on exit |
| Guided Assembly mode | PASS | Step 1–13 navigation (`Next`, `Prev`, restart) ghosts future parts and updates inspector |
| Component inspector metadata | PASS | Displays ID, clickable parent link, function, illustrative accuracy badge, related chips, sources |
| AI Component Assistant (Backend RAG) | PASS | Grounded citations (`MotoX-Ray Procedural Reference Model`), torque refusal, prompt-injection rejection |
| Photo Upload & Computer Vision modal | PASS | Rejects spoofed `.png` via magic bytes (`400`), previews valid PNG, requires user confirmation before switching model |
| Auth (Register, Login, Sessions, Logout) | PASS | Argon2id hashing, token revocation on logout, session save/delete, cross-user IDOR blocked (`404`) |
| Responsive layout (Desktop & 390px Mobile) | PASS | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`); inspector accessible on mobile/tablet |
| GLB/glTF external model loader | PARTIALLY WORKING | URL validation, size cap, and fused-mesh inspection verified via unit tests; no licensed external `.glb` file is bundled in `public/models/` yet |
| Chrome DevTools MCP attach (`chrome://inspect`) | BLOCKED | `DevToolsActivePort` missing in default user profile; worked around cleanly using Playwright launching isolated Chrome |
| Docker Compose full-container run | NOT IMPLEMENTED | `docker` CLI is not installed in the host environment (`docker` command not found) |

---

## C. Bugs Discovered and Fixed

### Bug 1: Camera Reset Drift with OrbitControls Damping
- **Description:** Clicking `Reset Cam` after orbiting/zooming moved the camera only partially (`X 4.2 Y 2.8 Z 7.3` instead of `X 4.8 Y 3.1 Z 6.8`).
- **Steps to Reproduce:** Orbit/zoom the 3D motorcycle in Chrome, then click `Reset Cam` in the bottom toolbar.
- **Root Cause:** `OrbitControls.enableDamping = true` retained residual `_sphericalDelta` and `_panOffset` velocity that continued drifting the camera on subsequent animation frames after `camera.position.set(...)`.
- **Files Modified:** [src/viewer/sceneController.ts](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/src/viewer/sceneController.ts)
- **Fix Implemented:** Temporarily set `controls.enableDamping = false` and called `controls.update()` to flush residual deltas before setting target/position and re-enabling damping, plus synced the HUD callback immediately.
- **Retest Result:** PASS — Playwright E2E verified HUD returns to `X 4.8 Y 3.1 Z 6.8` after drag + zoom + `Reset Cam`.

### Bug 2: Auth Modal Remained in `Register` Mode After Logout
- **Description:** After registering a new account and clicking `Log out`, the Auth modal returned to the `Create Account` form instead of `Sign In`.
- **Steps to Reproduce:** Open `Sign In` -> click `Register` -> register account -> click `Log out`.
- **Root Cause:** `handleLogout()` cleared `authToken` and `currentUser` without resetting component state `mode` back to `'login'`.
- **Files Modified:** [src/components/Modals/AuthSessionModal.tsx](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/src/components/Modals/AuthSessionModal.tsx)
- **Fix Implemented:** Reset `mode` to `'login'`, cleared `password`, `sessionTitle`, and `error` inside `handleLogout()`, and added expired-token handling in the session loader `useEffect`.
- **Retest Result:** PASS — Playwright E2E verified `Sign In` form button appears immediately after `Log out`.

### Bug 3: Stale AI Assistant Replies Persisted Across Component Selection Changes
- **Description:** Asking the AI assistant about `Engine block` and then selecting `Fuel tank` left the previous `Engine block` response visible in the AI tab.
- **Root Cause:** `PartInspector` stored `aiAnswer` and `aiError` in local component state with no reset effect on `vehicleId` or `selectedPartId` changes.
- **Files Modified:** [src/components/Inspector/PartInspector.tsx](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/src/components/Inspector/PartInspector.tsx), [tests/ui.test.tsx](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/tests/ui.test.tsx)
- **Fix Implemented:** Added a `useEffect` clearing `aiAnswer` and `aiError` whenever `vehicleId` or `selectedPartId` changes, plus a Vitest regression test.
- **Retest Result:** PASS — Vitest regression test (`clears stale AI answers when switching selected component`) passed.

### Bug 4: RAG Assistant Concatenated Unrelated Component Chunks
- **Description:** Asking `"What is the function of this component?"` while `Engine block` was selected returned `Engine block` followed by `Rider seat` because `matches[:2]` included a secondary lexical match (`"Primary function"`).
- **Root Cause:** `answer_component_question()` took the top 2 chunks globally across the vehicle even when an exact `part_key` match existed.
- **Files Modified:** [backend/app/ai/rag.py](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/backend/app/ai/rag.py), [backend/tests/test_api_and_security.py](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/backend/tests/test_api_and_security.py)
- **Fix Implemented:** Filtered `matches` strictly to `chunk.part_key == part_id` when a part-specific chunk exists and the question is not a comparison query.
- **Retest Result:** PASS — Verified in both Pytest (`"Rider seat" not in data["answer"]`) and Playwright screenshot `08-ai-assistant.png`.

### Bug 5: Mobile Canvas HUD Label Overlap (`390px` Viewport)
- **Description:** On `390x844` mobile viewports, `.scene-hint` wrapped onto two lines and overlapped `.tr` (`SCALE ILLUSTRATIVE 1:1`) and `.tl` (`FIG 02 / CAR ASSEMBLY`), while `.brand small` wrapped awkwardly in the top bar.
- **Files Modified:** [src/style.css](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/src/style.css)
- **Fix Implemented:** Hid `.scene-hint`, `.brand small`, and `.action-chip span` below `700px` and removed `.tl` vertical transform offset.
- **Retest Result:** PASS — Re-captured `10-mobile-responsive.png` confirms crisp non-overlapping headers and zero horizontal scroll overflow.

---

## D. Security Report

- **Checks Performed:**
  - `npm audit --omit=dev` -> `0 vulnerabilities`.
  - Backend Pytest security suite (`test_api_and_security.py`):
    - Verified Argon2id password hashes (`$argon2id$`) and generic invalid-login error (`401`).
    - Verified token revocation via `/api/auth/logout` blocks subsequent `/api/auth/me` (`401`).
    - Verified cross-user IDOR isolation on `/api/users/me/sessions` (`404` on foreign delete, `0` items listed).
    - Verified auth endpoint sliding-window rate limiting triggers `429 Too Many Requests`.
    - Verified prompt-injection blocking and unverified torque specification refusal in `/api/assistant/ask`.
    - Verified magic-byte validation rejects fake `.png` shell payload (`400`) and `.svg` XSS file (`400`).
    - Verified security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-Request-ID`).
  - GLTF loader unit tests verified rejection of cross-origin URLs, `..` traversal, and `.exe` extensions.
- **Remaining Risks:**
  - Rate limiting is in-memory per Uvicorn worker process (multi-worker production requires Redis).
  - Auth uses Bearer tokens in client memory rather than `HttpOnly` cookies.
  - `pip-audit` / SAST scanners were not run in CI.

---

## E. Performance Report

- **Initial Page Load (Playwright `networkidle`):** ~`1.66s – 3.33s` locally on Vite dev server.
- **Production Bundle (`vite build`):** `dist/assets/index-*.js` is `815.59 kB` (`219.47 kB` gzip) due to Three.js; builds cleanly in `4.91s`.
- **Memory & Rendering:** Derived X-Ray/Blueprint/Selection materials are cached once per base material and disposed on vehicle switch/unmount, preventing WebGL material leaks during repeated toggling.
- **Remaining Limitation:** Bundle splitting (`manualChunks` for `three`) is not yet configured to suppress Vite's `> 500 kB` chunk warning.

---

## F. Test Results (Post-Fix Final Run)

| Suite | Result | Details |
|---|---|---|
| TypeScript (`npm run typecheck`) | **PASS** | `0` errors across `src/`, `tests/`, `tests/e2e/` |
| Frontend Unit & 3D (`npm test`) | **PASS** | `12/12` passed (`tests/viewerLogic.test.ts`: 8, `tests/ui.test.tsx`: 4) |
| Production Build (`npm run build`) | **PASS** | `dist/` built cleanly in `4.91s` |
| Backend API & Security (`pytest -v`) | **PASS** | `6/6` passed in `2.43s` (1 Starlette `httpx` deprecation warning) |
| Browser E2E (`npm run test:e2e`) | **PASS** | `1/1` full end-to-end Chrome WebGL workflow passed in `14.4s` with `0` uncaught JS/5xx errors |

---

## G. Captured Browser Screenshots

All screenshots were captured directly from Google Chrome during the Playwright E2E run and visually inspected:

- [screenshots/01-main-dashboard.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/01-main-dashboard.png) — Main dashboard & 3D motorcycle viewer
- [screenshots/02-component-inspector.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/02-component-inspector.png) — Selected `Fuel tank` synchronized with inspector
- [screenshots/03-xray-mode.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/03-xray-mode.png) — X-Ray transparency revealing internal engine & frame
- [screenshots/04-exploded-view.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/04-exploded-view.png) — Exploded assembly separation
- [screenshots/05-blueprint-mode.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/05-blueprint-mode.png) — Blueprint wireframe mode
- [screenshots/06-assembly-mode.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/06-assembly-mode.png) — Guided Assembly mode (Step 2 of 13)
- [screenshots/07-ev-coupe.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/07-ev-coupe.png) — Multi-vehicle switch to EV Coupe Concept
- [screenshots/08-ai-assistant.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/08-ai-assistant.png) — Grounded AI Assistant answer with citations
- [screenshots/09-vision-upload.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/09-vision-upload.png) — Photo Scan upload analysis with uncertainty disclaimer
- [screenshots/10-mobile-responsive.png](file:///c:/Users/vardh/OneDrive/Desktop/x-ray/screenshots/10-mobile-responsive.png) — `390x844` responsive mobile layout

---

## H. Remaining Work

1. Supply licensed multi-part `.glb` vehicle models in `public/models/` (prepared per `docs/BLENDER_ASSET_WORKFLOW.md`) and verified OEM manual documents for RAG ingestion.
2. Connect an optional pretrained vehicle classifier checkpoint and external LLM API key via `.env` if beyond-heuristic vision and LLM synthesis are needed.
3. Run `docker compose up --build` on a host with Docker installed and configure `manualChunks` in `vite.config.ts` to split Three.js into its own bundle chunk.
