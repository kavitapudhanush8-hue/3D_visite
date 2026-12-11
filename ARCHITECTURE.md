# Architecture — Vehicle X-Ray 3D Blueprint

## High-Level System Overview

```text
+---------------------------------------------------------------+
|                Frontend (React + TypeScript + Vite)           |
|  - TopBar / Modals (Auth, Saved Sessions, Photo Scan)         |
|  - ComponentTree (Search, Vehicle Switcher, Hierarchy)        |
|  - SceneCanvas + SceneController (Three.js + OrbitControls)   |
|    * Procedural Vehicles (Motorcycle & EV Coupe)              |
|    * Safe GLB/glTF Asset Loader & Fused-Mesh Inspector        |
|    * Reversible X-Ray, Blueprint, Exploded, Assembly Modes    |
|  - PartInspector + AI Assistant Tab                           |
|  - Zustand Viewer Store + Typed API Client                    |
+-------------------------------+-------------------------------+
                                | HTTPS / JSON + Multipart
                                v
+---------------------------------------------------------------+
|                Backend (Python + FastAPI + SQLAlchemy)        |
|  - SecurityHeadersMiddleware + SlidingWindowRateLimiter       |
|  - /api/auth/*       (Argon2id + JWT + RevokedToken table)    |
|  - /api/vehicles/*   (Normalized Vehicle & Component DB)      |
|  - /api/parts/*      (Component metadata & relationships)     |
|  - /api/assistant/*  (Vehicle-scoped TF-IDF RAG + Guardrails) |
|  - /api/vision/*     (Magic-byte validated photo upload)      |
|  - /api/users/me/*   (Owner-scoped Inspection Sessions)       |
+-------------------------------+-------------------------------+
                                |
                                v
+---------------------------------------------------------------+
|           Database (SQLite dev / PostgreSQL prod)             |
+---------------------------------------------------------------+
```

## Key Design Decisions

1. **Separated 3D Lifecycle (`SceneController`)**: Three.js rendering, raycasting (click vs. orbit-drag filtering), smooth exploded interpolation, and derived-material caching live outside React components so toggles do not leak WebGL materials or re-create the WebGLRenderer.
2. **Honest Accuracy Boundaries**: Procedural models and heuristic photo classification are explicitly labeled `illustrative`. Unknown OEM specifications return `insufficient_evidence` rather than fabricated values.
3. **GLB/glTF Readiness**: `src/viewer/gltfLoader.ts` enforces same-origin/relative `.glb`/`.gltf` validation, size limits, node-to-part-ID mapping, and single-fused-mesh warnings.
