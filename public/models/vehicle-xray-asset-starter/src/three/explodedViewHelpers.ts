import * as THREE from "three";

export interface ExplodedPart {
  object: THREE.Object3D;
  /** Local-space direction and distance from the model's centre. */
  direction?: THREE.Vector3;
  distance: number;
}

const originalPositions = new WeakMap<THREE.Object3D, THREE.Vector3>();

/**
 * Applies a simple exploded offset to supplied component objects.
 * For production, store per-part directions/distances in vehicle metadata.
 */
export function setExplodedView(parts: ExplodedPart[], enabled: boolean): void {
  for (const part of parts) {
    if (!originalPositions.has(part.object)) {
      originalPositions.set(part.object, part.object.position.clone());
    }
    const original = originalPositions.get(part.object)!;

    if (!enabled) {
      part.object.position.copy(original);
      continue;
    }

    const direction = (part.direction ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
    part.object.position.copy(original).addScaledVector(direction, part.distance);
  }
}
