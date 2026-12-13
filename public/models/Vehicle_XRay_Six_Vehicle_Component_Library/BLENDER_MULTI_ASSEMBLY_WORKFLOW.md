# Multi-GLB Blender / CAD preparation checklist

## Export each assembly independently

For each vehicle, export the assemblies listed in its metadata JSON. Example: exterior, powertrain, chassis, wheels-brakes, interior and internal-engine.

## Naming convention

Use the exact mesh names from each component's `meshNames` field. Examples:
- `Engine_Block`
- `Fuel_Tank`
- `Front_Wheel`
- `Battery_Pack`
- `Rear_Drive_Unit`

A component can map to multiple mesh names. Update `meshNames` if the model uses different names.

## Alignment rules

All assembly GLBs for one vehicle must share:
- the same origin/reference point,
- the same up and forward axes,
- the same units and scale,
- consistent world placement.

Do not center each assembly independently if it will be loaded into the same vehicle scene; doing so will make assemblies misalign.

## Mesh separation

A single fused mesh may not be separable into meaningful parts automatically. Use source CAD assemblies when possible. If manually separating geometry in Blender, inspect the topology and avoid claiming OEM-level detail unless verified.

## Export

Use Blender File > Export > glTF 2.0 and select GLB. Include needed meshes, materials and textures. Test every exported GLB in a viewer and in the target application.

## Before marking ready

- [ ] Source and license recorded
- [ ] Correct vehicle/variant confirmed
- [ ] Assembly opens without errors
- [ ] Named mesh nodes exist
- [ ] Scale/orientation match other assemblies
- [ ] Materials/textures work
- [ ] Component selection maps correctly
- [ ] Exploded offsets tested and reset
- [ ] Internal geometry physically present where claimed
