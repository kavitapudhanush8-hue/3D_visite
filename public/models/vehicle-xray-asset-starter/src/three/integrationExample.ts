/**
 * Framework-neutral integration example.
 * Call this from your existing vehicle-selection handler.
 */
import * as THREE from "three";
import { getVehicleAsset } from "../assets/vehicleAssetRegistry";
import { loadVehicleModel } from "./loadVehicleModel";
import { disposeVehicleModel } from "./vehicleComponentUtils";

let activeVehicleRoot: THREE.Group | null = null;

export async function showVehicleInExistingScene(
  scene: THREE.Scene,
  vehicleId: string,
): Promise<THREE.Group> {
  const asset = getVehicleAsset(vehicleId);

  if (!asset) {
    throw new Error(`Vehicle "${vehicleId}" is not configured in vehicle-assets.json.`);
  }
  if (!asset.exteriorModel || asset.assetStatus !== "ready") {
    throw new Error(`${asset.manufacturer} ${asset.model}: 3D model asset is not ready yet.`);
  }

  const loaded = await loadVehicleModel(asset.exteriorModel);

  if (activeVehicleRoot) {
    disposeVehicleModel(activeVehicleRoot);
  }

  activeVehicleRoot = loaded.root;
  scene.add(loaded.root);
  return loaded.root;
}
