# Vehicle X-Ray – Asset Integration Starter

This ZIP is an **asset-management and GLB-loader starter kit** for an existing React/Three.js Vehicle X-Ray application. It is not a complete vehicle model pack and does not contain manufacturer-authentic 3D geometry.

## Included

- `src/assets/vehicle-assets.json` – central asset manifest.
- `src/assets/vehicleAssetTypes.ts` – TypeScript data types.
- `src/assets/vehicleAssetRegistry.ts` – helpers to query vehicle assets.
- `src/three/loadVehicleModel.ts` – GLB/GLTF loader using Three.js `GLTFLoader`.
- `src/three/vehicleComponentUtils.ts` – mesh lookup, component summary, basic X-Ray opacity, and disposal.
- `src/three/explodedViewHelpers.ts` – helper for exploded offsets.
- `src/three/integrationExample.ts` – framework-neutral example for loading into an existing Three.js scene.
- `scripts/validate-vehicle-assets.mjs` – checks configured paths, extensions and 50 MB limit.
- `public/models/classic-350/` – empty destination folder for your own licensed model files.

## Important before integrating

This is a starter kit, not a drop-in replacement for your current app. Your project structure, current viewer, state management and Three.js version must be inspected before copying or merging files. Keep a backup or Git commit first.

## Requirements

- Node.js (recommended current LTS)
- Three.js
- TypeScript if using the `.ts` files
- A Vite-style `public/` directory

Install dependencies in your existing project if not already present:

```bash
npm install three
npm install -D typescript
```

If your app uses React Three Fiber, Next.js, or a different asset path convention, adapt the integration to that setup instead of blindly copying it.

## Add your first model

1. Obtain a model you are legally allowed to use.
2. Confirm whether the model is the correct vehicle, year and variant.
3. Open it in Blender and inspect the object hierarchy.
4. Prefer separate, meaningfully named mesh objects for parts you want selectable.
5. Export to GLB.
6. Put the file here:

```text
public/models/classic-350/exterior.glb
```

7. Update `src/assets/vehicle-assets.json`:

```json
{
  "id": "classic-350",
  "manufacturer": "Royal Enfield",
  "model": "Classic 350",
  "assetStatus": "ready",
  "accuracy": "unverified",
  "exteriorModel": "/models/classic-350/exterior.glb",
  "assemblies": [],
  "notes": "Record the source and license in your project asset register."
}
```

Only use `manufacturer-verified` when the model's identity and geometry have been verified against a trustworthy source. A marketplace title alone is not proof of exact model accuracy.

8. Validate configured paths:

```bash
node scripts/validate-vehicle-assets.mjs
```

The validator checks file existence and size. It does **not** prove that a GLB is valid, that it depicts the claimed vehicle, or that it contains accurate internal parts. The browser loader is needed to test actual loading.

## Minimal loader usage

```ts
const loaded = await loadVehicleModel("/models/classic-350/exterior.glb");
scene.add(loaded.root);
console.log(loaded.meshesByName);
```

Use `findMeshesByName(root, "Engine_Block")` for named mesh lookup. Names must match the actual exported object names.

## Exploded view limitations

The included exploded helper applies offsets to objects you provide. It does not automatically know engineering assembly relationships or safe separation directions. Define per-component directions and distances after inspecting the actual model.

For internal exploration, you may need additional detailed assembly models (engine, gearbox, suspension, etc.). An exterior GLB does not reveal hidden geometry that is not present in the file.

## Security and licensing

- Do not commit API keys or secrets in this asset package.
- Validate uploaded model files on the backend if you later add admin uploads.
- Keep a record of each asset's author, source URL, license, attribution and permitted commercial use.
- Do not use an asset in a public or commercial application unless its license permits that use.
