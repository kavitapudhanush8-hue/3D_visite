import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { LoadedVehicleModel } from "../assets/vehicleAssetTypes";

const gltfLoader = new GLTFLoader();

/**
 * Loads a GLB/GLTF file and returns its root group plus a searchable mesh index.
 * This function does not add the model to a scene; the caller owns placement.
 */
export async function loadVehicleModel(modelUrl: string): Promise<LoadedVehicleModel> {
  if (!modelUrl || typeof modelUrl !== "string") {
    throw new Error("A valid vehicle model URL is required.");
  }

  const gltf = await gltfLoader.loadAsync(modelUrl);
  const root = gltf.scene;
  const meshes: THREE.Mesh[] = [];
  const meshesByName = new Map<string, THREE.Mesh[]>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;

    meshes.push(object);
    const name = object.name?.trim() || "UnnamedMesh";
    const existing = meshesByName.get(name) ?? [];
    existing.push(object);
    meshesByName.set(name, existing);

    object.castShadow = true;
    object.receiveShadow = true;
  });

  if (meshes.length === 0) {
    throw new Error(`The model loaded but contains no mesh objects: ${modelUrl}`);
  }

  return {
    root,
    meshes,
    meshesByName,
    animations: gltf.animations ?? [],
    sourceUrl: modelUrl,
  };
}

/** Adds a loaded model to a scene and returns the same root group. */
export function addVehicleModelToScene(
  scene: THREE.Scene,
  loaded: LoadedVehicleModel,
): THREE.Group {
  scene.add(loaded.root);
  return loaded.root;
}
