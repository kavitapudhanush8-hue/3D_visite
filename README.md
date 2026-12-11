# Vehicle X-Ray 3D Blueprint

An interactive 3D engineering exploration application inspired by futuristic holographic vehicle workstations. Built with React, TypeScript, Three.js, Zustand, Vite, and a modular Python FastAPI backend.

## Implemented Features

- **Interactive 3D Vehicle Viewer (Three.js + OrbitControls)**
  - Supports conceptual motorcycle (13 named component groups including `brakingSystem`) and conceptual EV coupe car (12 named component groups).
  - Orbit, zoom, pan, camera reset, model reset, and fullscreen workspace.
  - Click-vs-drag raycasting for accurate part picking without breaking camera orbit.
  - Reversible **X-Ray**, **Blueprint wireframe**, smooth interpolated **Exploded view**, and **Guided Assembly** modes with zero material-cloning leaks.
- **GLB / glTF Asset Pipeline (`src/viewer/gltfLoader.ts`)**
  - Origin/extension validation, 50 MB size safety cap, mesh-to-part-ID mapping, and single-fused-mesh detection with Blender workflow guidance ([docs/BLENDER_ASSET_WORKFLOW.md](docs/BLENDER_ASSET_WORKFLOW.md)).
- **Modular Engineering Dashboard**
  - Searchable hierarchical component tree synchronized with 3D selection.
  - Component inspector displaying parent assembly links, function, material/verification badges, connected components, and source references.
  - AI Assistant tab, Photo Analysis upload modal, and Account / Saved Inspection Sessions modal.
- **FastAPI Backend (`backend/`)**
  - Argon2id authentication + JWT token revocation on logout.
  - Normalized SQLAlchemy schema (`users`, `vehicles`, `components`, `documents`, `document_chunks`, `assembly_steps`, `inspection_sessions`, `ai_conversations`, `revoked_tokens`).
  - Vehicle-scoped TF-IDF RAG assistant with prompt-injection defense and explicit refusal for unverified OEM specs.
  - Magic-byte validated image upload analyzer with immediate temporary file cleanup and honest uncertainty notices.

## Important Scope & Accuracy Note

The bundled 3D vehicles are **conceptual illustrative models** built from procedural geometry. An exterior photograph cannot reveal hidden internal assemblies, and illustrative materials/offsets are not OEM CAD data or repair instructions.

## Quick Start (Local Development)

### 1. Frontend
```bash
npm install
npm run dev
```
Vite serves the frontend at `http://localhost:5173`.

### 2. Backend (Optional for API, Auth, RAG & Vision Upload)
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

## Verification Commands
```bash
npm run typecheck
npm test
npm run build
```
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Documentation Index
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)
- [SECURITY.md](SECURITY.md)
- [TESTING.md](TESTING.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [DEVELOPMENT_CONTEXT.md](DEVELOPMENT_CONTEXT.md)
- [docs/BLENDER_ASSET_WORKFLOW.md](docs/BLENDER_ASSET_WORKFLOW.md)
