# Vehicle X-Ray 3D Blueprint — Development Context

## Current Architecture & Status

- **Frontend (Root: React 18 + TypeScript + Vite + Three.js + Zustand)**:
  - `src/viewer/proceduralVehicles.ts`: Modular procedural geometry for `proto-street-bike-v1` (13 groups) and `proto-ev-coupe-v1` (12 groups).
  - `src/viewer/gltfLoader.ts`: Safe `.glb`/`.gltf` loader with origin/path validation and fused-mesh inspection.
  - `src/viewer/sceneController.ts`: Three.js lifecycle, click-vs-drag raycasting, smooth exploded interpolation, cached reversible X-Ray/Blueprint/Assembly Ghost materials, and resource disposal.
  - `src/store/useViewerStore.ts`: Single source of truth for vehicle selection, part selection, visual modes, assembly steps, and auth state.
  - `src/components/`: `TopBar`, `ComponentTree`, `SceneCanvas`, `BottomToolbar`, `PartInspector`, `VisionUploadModal`, `AuthSessionModal`.
- **Backend (`backend/app/`)**:
  - FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Argon2id + PyJWT + Pillow.
  - Automatic SQLite local dev database seeding (`seed_initial_data`) and PostgreSQL production support via `DATABASE_URL` in `.env`.
- **Core Rules**:
  - Never fabricate OEM specifications, torque values, wiring diagrams, or citations.
  - Never claim exterior photos reveal hidden internal geometry.
  - Keep secrets strictly in `.env` (backend only), never in `VITE_*`.
