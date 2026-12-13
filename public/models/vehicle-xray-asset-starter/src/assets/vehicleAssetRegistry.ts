import manifest from "./vehicle-assets.json";
import type { VehicleAssetManifest, VehicleAssetRecord } from "./vehicleAssetTypes";

const typedManifest = manifest as VehicleAssetManifest;

export function getAllVehicleAssets(): VehicleAssetRecord[] {
  return typedManifest.vehicles;
}

export function getVehicleAsset(vehicleId: string): VehicleAssetRecord | undefined {
  return typedManifest.vehicles.find((vehicle) => vehicle.id === vehicleId);
}

export function getExteriorModelUrl(vehicleId: string): string | null {
  const record = getVehicleAsset(vehicleId);
  if (!record || record.assetStatus !== "ready") return null;
  return record.exteriorModel;
}

export function isVehicleAssetReady(vehicleId: string): boolean {
  const record = getVehicleAsset(vehicleId);
  return Boolean(record && record.assetStatus === "ready" && record.exteriorModel);
}
