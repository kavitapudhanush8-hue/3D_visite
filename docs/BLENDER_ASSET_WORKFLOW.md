# Blender Asset Preparation Workflow (GLB / glTF)

Many downloaded 3D vehicle models arrive as a **single fused mesh**. When a model is fused, the viewer cannot select individual components, fade only outer panels in X-Ray mode, or separate subassemblies in Exploded view.

## Preparing a Vehicle Model in Blender

1. **Inspect Licensing & Provenance**
   - Confirm commercial/educational redistribution terms before importing.
   - Record license URL and author attribution in vehicle metadata.

2. **Separate Fused Meshes**
   - Select the fused object and press `Tab` (Edit Mode).
   - Select connected geometry (`L` over a component or `P` -> *By Loose Parts*).
   - Re-combine sub-parts logically (`Ctrl + J`) so each major component is one named object.

3. **Apply Canonical Node Names**
   Name objects in Blender Outliner to match `meshNames` in the vehicle data schema:
   - Motorcycle: `frame`, `swingarm`, `frontWheel`, `rearWheel`, `brakingSystem`, `engine`, `exhaust`, `tank`, `seat`, `fork`, `rearSuspension`, `handlebar`, `headlight`
   - Car: `chassis`, `batteryPack`, `frontDrive`, `rearDrive`, `frontWheels`, `rearWheels`, `frontSuspension`, `rearSuspension`, `brakingSystem`, `steeringRack`, `bodyShell`, `headlightCluster`

4. **Normalize Origin & Scale**
   - Place the vehicle bottom center near `(0, 0, 0)` with `+X` forward and `+Y` up.
   - Apply transforms (`Ctrl + A` -> *All Transforms*).

5. **Export as GLB**
   - `File -> Export -> glTF 2.0 (.glb/.gltf)`
   - Format: `glTF Binary (.glb)`
   - Enable `+Y Up` and `Apply Modifiers`.
   - Keep final file size under `50 MB`.
