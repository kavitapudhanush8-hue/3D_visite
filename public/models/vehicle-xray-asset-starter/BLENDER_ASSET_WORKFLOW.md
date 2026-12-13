# Blender Asset Preparation Workflow

## Goal

Prepare a legally obtained vehicle model for use in a Three.js viewer, with named meshes that can be selected independently.

## 1. Inspect the source model

- Open the downloaded model in Blender.
- Check units, scale, orientation and origin.
- Inspect the Outliner to see whether parts are separate objects.
- Check for missing textures or materials.
- Keep an untouched copy of the source file.

## 2. Organize components

Use clear, stable names, for example:

- `Fuel_Tank`
- `Main_Frame`
- `Engine_Block`
- `Front_Wheel`
- `Rear_Wheel`
- `Handlebar`
- `Front_Fork`
- `Exhaust`
- `Front_Brake`
- `Rear_Brake`

Do not rename components based on guesses. If a part cannot be identified confidently, use a neutral name such as `Mesh_001` and document that it is unidentified.

## 3. Separate meshes carefully

If the source is already an assembly, preserve its object hierarchy.

If it is a single mesh, Edit Mode separation may be possible only when the geometry is actually disconnected or can be manually selected. A fused mesh cannot always be cleanly separated automatically.

Avoid destructive edits to the source copy.

## 4. Origins and exploded view

- Keep the vehicle's overall origin consistent.
- Set component origins deliberately where rotation is needed.
- Record each component's original transform.
- Define exploded-view direction and distance in application metadata.
- Test that parts return to their exact original positions.

## 5. Export GLB

- Select the intended objects.
- Use File → Export → glTF 2.0.
- Choose GLB as the format.
- Include required meshes, materials and textures.
- Export a test copy and inspect it in a GLB viewer and in the application.

## 6. Internal assemblies

A detailed exterior shell is not an internal mechanical assembly. Obtain separate licensed CAD/3D assemblies for hidden engine, gearbox, suspension or brake internals. Align and scale them using reliable dimensions or reference geometry.

## 7. Final QA checklist

- [ ] Correct model identity and variant documented
- [ ] Asset license recorded
- [ ] Mesh names are stable and meaningful
- [ ] No missing textures
- [ ] Correct orientation and scale
- [ ] GLB opens successfully
- [ ] Component selection tested in browser
- [ ] X-Ray opacity tested
- [ ] Exploded offsets tested and reset
- [ ] No claim of OEM accuracy without verification
