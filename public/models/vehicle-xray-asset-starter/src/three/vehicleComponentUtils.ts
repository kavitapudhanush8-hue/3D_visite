import * as THREE from "three";

/**
 * Find objects by exact name. Meshes should have stable, unique names in Blender.
 * Duplicate names are returned as an array rather than silently choosing one.
 */
export function findMeshesByName(root: THREE.Object3D, targetName: string): THREE.Mesh[] {
  const matches: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && object.name === targetName) {
      matches.push(object);
    }
  });
  return matches;
}

/** Return a simple component list suitable for a tree or inspector UI. */
export function getComponentSummary(root: THREE.Object3D) {
  const rows: Array<{ name: string; type: string; visible: boolean }> = [];
  root.traverse((object) => {
    if (object === root) return;
    if (object instanceof THREE.Mesh || object instanceof THREE.Group) {
      rows.push({
        name: object.name || "Unnamed component",
        type: object instanceof THREE.Mesh ? "mesh" : "group",
        visible: object.visible,
      });
    }
  });
  return rows;
}

/** Apply a temporary X-Ray opacity to mesh materials. Call restore afterwards. */
export function setModelXRay(root: THREE.Object3D, enabled: boolean, opacity = 0.22): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];

    materials.forEach((material) => {
      material.transparent = enabled;
      material.opacity = enabled ? opacity : 1;
      material.depthWrite = !enabled;
      material.needsUpdate = true;
    });
  });
}

/**
 * Dispose GPU resources when removing a model permanently.
 * Do not call if geometries/materials are shared with another live model.
 */
export function disposeVehicleModel(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    });
  });
  root.removeFromParent();
}
