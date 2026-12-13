export type AssetStatus = "ready" | "missing" | "managed-elsewhere";
export type AssetAccuracy = "manufacturer-verified" | "illustrative" | "unverified";

export interface VehicleAssemblyAsset {
  id: string;
  label: string;
  /** URL relative to the Vite public directory, e.g. /models/classic-350/engine.glb */
  modelPath: string;
  /** Optional parent component name in the exterior model. */
  attachTo?: string;
}

export interface VehicleAssetRecord {
  id: string;
  manufacturer: string;
  model: string;
  year?: number | null;
  variant?: string | null;
  assetStatus: AssetStatus;
  accuracy: AssetAccuracy;
  /** URL relative to public/, e.g. /models/classic-350/exterior.glb */
  exteriorModel: string | null;
  assemblies: VehicleAssemblyAsset[];
  notes?: string;
}

export interface VehicleAssetManifest {
  version: number;
  vehicles: VehicleAssetRecord[];
}

export interface LoadedVehicleModel {
  root: import("three").Group;
  /** All meshes found in the loaded scene, including nested meshes. */
  meshes: import("three").Mesh[];
  /** Meshes grouped by their exact object name. */
  meshesByName: Map<string, import("three").Mesh[]>;
  animations: import("three").AnimationClip[];
  sourceUrl: string;
}
