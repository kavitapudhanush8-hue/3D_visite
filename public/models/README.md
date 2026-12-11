# 3D Vehicle Assets Directory (`public/models/`)

Place licensed `.glb` or `.gltf` vehicle models here so they can be served from `/models/<filename>.glb`.

## Requirements for Interactive Models
1. Verify license and usage permissions before adding any asset.
2. Separate subassemblies into distinct named mesh nodes matching the `meshNames` in `src/data/vehicles/`.
3. Keep file sizes under 50 MB and optimize geometry/textures before committing.
4. See [docs/BLENDER_ASSET_WORKFLOW.md](../../docs/BLENDER_ASSET_WORKFLOW.md) for Blender preparation steps.
