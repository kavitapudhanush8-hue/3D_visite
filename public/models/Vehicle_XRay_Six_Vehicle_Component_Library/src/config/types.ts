export type AssetStatus = "ready" | "missing" | "invalid";
export type AccuracyStatus = "manufacturer-verified" | "illustrative" | "unverified";

export interface AssemblyAsset {
  id: string;
  modelPath: string;
  status: AssetStatus;
}

export interface VehicleAssetEntry {
  id: string;
  manufacturer: string;
  model: string;
  year?: number | null;
  assetStatus: AssetStatus;
  accuracy: AccuracyStatus;
  metadataPath: string;
  assemblies: AssemblyAsset[];
}

export interface ComponentMapping {
  id: string;
  name: string;
  assemblyId: string;
  category: string;
  description: string;
  /** Exact GLB node/mesh names. Can contain multiple names for split meshes. */
  meshNames: string[];
  parentId: string | null;
  selectable: boolean;
  xrayEligible: boolean;
  exploded: {
    enabled: boolean;
    direction: [number, number, number];
    distance: number;
  };
  dataConfidence: string;
}

export interface VehicleMetadata {
  schemaVersion: string;
  vehicle: {
    id: string;
    manufacturer: string;
    model: string;
    year?: number | null;
    variant?: string | null;
    vehicleType: string;
    powertrainType: string;
    assetStatus: AssetStatus;
    accuracy: AccuracyStatus;
  };
  coordinateSystem: { upAxis: "Y"; forwardAxis: "-Z"; units: "meters" | "centimeters" };
  assemblies: Array<{
    id: string; label: string; modelPath: string; description: string;
    status: AssetStatus; required: boolean;
  }>;
  components: ComponentMapping[];
  sourceAndLicense: Record<string, unknown>;
  notes: string[];
}
