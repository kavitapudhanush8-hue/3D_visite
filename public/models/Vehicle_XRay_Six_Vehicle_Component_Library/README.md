# Vehicle X-Ray – Six-Vehicle Component Library

This package provides **component metadata templates, mesh-name mappings, multi-GLB assembly paths, and a Three.js GLTFLoader configuration** for the six vehicles shown in the supplied Vehicle Library screenshot:

1. Royal Enfield Classic 350
2. Hyundai Creta
3. Suzuki GSX-S1000
4. Tesla Model 3
5. Tata Nexon
6. Yamaha R15 V4

## Important: this ZIP does not contain 3D model geometry

No GLB/GLTF files were supplied, so this package contains no actual vehicle meshes. The folders under `public/models/` are empty placeholders. Every assembly is initially marked `missing`.

The component names and descriptions are a proposed generic mapping template. They are not OEM-confirmed parts lists for a specific market, model-year, trim or variant. Verify them against the actual model and reliable technical documents before claiming accuracy. Tesla Model 3 motor configuration, and Creta/Nexon powertrain components, vary by variant.

## Package structure

- `metadata/<vehicle-id>.json`: vehicle-specific assemblies, component descriptions and expected GLB node names.
- `src/config/vehicleAssetManifest.json`: central manifest with paths and initial missing statuses.
- `src/config/types.ts`: TypeScript interfaces.
- `src/loaders/vehicleAssemblyLoader.ts`: loads multiple GLB assemblies, indexes meshes by name, maps component IDs to meshes, applies a basic selection highlight and X-Ray opacity, and disposes model resources.
- `public/models/<vehicle-id>/<assembly-id>/`: destination folders for your licensed assembly files.

## Multiple-file layout

Example for Classic 350:

```text
public/models/classic-350/
  exterior/exterior.glb
  powertrain/powertrain.glb
  chassis/chassis.glb
  wheels-brakes/wheels-brakes.glb
  controls-electrical/controls-electrical.glb
  internal-engine/internal-engine.glb
```

The actual filenames and paths are recorded in `metadata/classic-350.json` and the central manifest. You can choose to omit an assembly you do not have.

## How to add a real asset

1. Obtain a model you are permitted to use (including commercial rights if your app will be commercial).
2. Confirm the exact vehicle year, variant, market and drivetrain.
3. Prepare the file in Blender or a CAD-to-glTF pipeline.
4. Give each selectable object a stable mesh name matching `meshNames` in the metadata JSON, or edit the metadata to match the GLB's actual names.
5. Export each assembly as GLB.
6. Put each file at the exact path specified in the manifest.
7. Change that assembly's status from `missing` to `ready` in both the central manifest and vehicle metadata.
8. Set the vehicle's `assetStatus` to `ready` only when the required exterior asset is available and tested.
9. Load the corresponding metadata JSON in your app and call `loadVehicleAssemblies(metadata)`.
10. Test actual browser loading, mesh selection, transparency and assembly placement.

## Loader usage

Install Three.js in your existing project if needed:

```bash
npm install three
npm install -D typescript
```

Example:

```ts
import * as THREE from "three";
import { loadVehicleAssemblies, setVehicleXRay } from "./loaders/vehicleAssemblyLoader";
import classicMetadata from "../metadata/classic-350.json";

const result = await loadVehicleAssemblies(classicMetadata, {
  assemblyIds: ["exterior", "powertrain", "chassis"],
});
scene.add(result.root);

// Select component by metadata ID:
const engineMeshes = result.componentMeshes.get("engine_block") ?? [];

// Toggle X-Ray:
setVehicleXRay(result, true, 0.25);
```

Ensure TypeScript JSON imports are enabled (`resolveJsonModule: true`) or load JSON through your app's existing data-fetching method. Adjust import paths to your actual project.

## Placement and coordinate alignment

Multiple GLBs do not automatically line up. Export each assembly using the same coordinate origin, orientation, unit scale and reference dimensions. This package assumes Y-up, forward -Z, meters as a suggested convention. Change the metadata and pipeline if your project uses another convention.

## Exploded view

Each component has an initial generic exploded direction and distance. These are placeholders, not engineering-derived separation vectors. Create and test per-part offsets after loading the actual model. Preserve original transforms so parts can return exactly to their assembled positions.

## Internal assemblies

Internal engine parts are only shown if actual geometry is included in the internal assembly GLB. The loader cannot infer pistons, crankshafts, battery modules or hidden parts from an exterior shell. For Tesla, internal battery/drive-unit geometry must be supplied as separate suitable assets. For petrol vehicles, internal engine components likewise require actual detailed models.

## Accuracy, sources and licenses

For every asset, record:
- Source URL and author
- License and attribution requirements
- Whether commercial use and modification are allowed
- Exact vehicle model year, trim and market
- Whether the geometry is OEM CAD, reverse-engineered, generic or illustrative
- Verification evidence and date

Do not mark `accuracy` as `manufacturer-verified` based only on a marketplace title or image. Do not describe generic component information as vehicle-specific OEM specifications.

## Known limitations

- This is an integration starter, not a complete drop-in app patch. Merge it with your existing viewer/state management after inspecting the current project.
- The loader does not implement a full exploded-view controller, collision handling, assembly constraints, or a production component inspector.
- X-Ray opacity is a simple material override; transparent material sorting and multi-material models may need additional handling.
- Selection highlight changes emissive material where supported; production code should clone/shared-material-manage materials to avoid affecting unrelated meshes.
- Model loading is sequential in this example. You may add parallel loading with cancellation and progress aggregation after testing.
