# Contributing

1. Inspect `ARCHITECTURE.md`, `SECURITY.md`, and `DEVELOPMENT_CONTEXT.md` before making changes.
2. Keep 3D scene logic (`src/viewer/`), vehicle metadata (`src/data/`), state (`src/store/`), and UI components (`src/components/`) cleanly separated.
3. Never fabricate OEM specifications, citations, or internal geometry accuracy. Mark conceptual assets as `illustrative`.
4. Run all checks before submitting changes:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - `backend\.venv\Scripts\python.exe -m pytest -v` (inside `backend/`)
