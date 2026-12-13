export type VehicleCategory = 'motorcycle' | 'car';

export type MotorcycleSubcategory =
  | 'Sports bike'
  | 'Naked bike'
  | 'Cruiser'
  | 'Adventure motorcycle'
  | 'Scooter'
  | 'Electric motorcycle';

export type CarSubcategory =
  | 'Hatchback'
  | 'Sedan'
  | 'SUV'
  | 'Sports car'
  | 'Luxury car'
  | 'Electric car'
  | 'Hybrid car';

export type VehicleSubcategory = MotorcycleSubcategory | CarSubcategory | string;

export type AccuracyStatus = 'illustrative' | 'verified' | 'partial' | 'unavailable';

export type ComponentKind =
  | 'wheel'
  | 'frame'
  | 'body'
  | 'control'
  | 'suspension'
  | 'engine'
  | 'electrical'
  | 'braking';

export type VisualMode = 'normal' | 'xray' | 'blueprint';

export type CameraPreset = 'iso' | 'front' | 'side' | 'top';

export interface VehicleSpecificationProfile {
  basic?: {
    vehicleType?: string;
    country?: string;
  };
  powertrain?: {
    engineType?: string;
    displacementCc?: string;
    cylinders?: string;
    valves?: string;
    cooling?: string;
    fuelInjection?: string;
    batteryCapacity?: string;
    motorType?: string;
  };
  performance?: {
    maxPower?: string;
    maxTorque?: string;
    topSpeed?: string;
    acceleration?: string;
    efficiency?: string;
    range?: string;
  };
  transmission?: {
    transmissionType?: string;
    gears?: string;
    clutchType?: string;
    driveType?: string;
  };
  fuelEnergy?: {
    fuelType?: string;
    tankCapacity?: string;
    batteryCapacity?: string;
    chargingType?: string;
    chargingTime?: string;
  };
  dimensionsWeight?: {
    length?: string;
    width?: string;
    height?: string;
    wheelbase?: string;
    groundClearance?: string;
    seatHeight?: string;
    kerbWeight?: string;
    grossWeight?: string;
  };
}

export interface ComponentSpecification {
  label: string;
  value: string;
  unit?: string;
  verified: boolean;
  sourceId?: string;
}

export interface SourceReference {
  id: string;
  title: string;
  section?: string;
  page?: number;
  publisher?: string;
  note?: string;
}

export interface ComponentPart {
  id: string;
  vehicleId: string;
  name: string;
  group: string;
  kind: ComponentKind;
  parentId: string | null;
  meshNames: string[];
  description: string;
  primaryFunction: string;
  workingPrinciple?: string;
  physicalPosition?: string;
  maintenanceInfo?: string;
  commonFailures?: string;
  safetyPrecautions?: string;
  material: string;
  materialVerified: boolean;
  accuracy: AccuracyStatus;
  explodeOffset: [number, number, number];
  relatedIds: string[];
  specifications: ComponentSpecification[];
  sourceIds: string[];
}

export interface AssemblyStep {
  stepNumber: number;
  partId: string;
  title: string;
  description: string;
  parentId: string | null;
  verified: boolean;
  note?: string;
}

export interface VehicleDefinition {
  id: string;
  category: VehicleCategory;
  subCategory: VehicleSubcategory;
  make: string;
  model: string;
  year: number | null;
  variant: string | null;
  fuelType: string;
  country: string | null;
  displayName: string;
  shortDescription: string;
  thumbnailUrl: string | null;
  accuracy: AccuracyStatus;
  accuracyNote: string;
  assetUrl: string | null;
  assetFormat: 'procedural' | 'glb' | 'gltf' | 'unavailable';
  modelAvailable: boolean;
  scaleLabel: string;
  specs: VehicleSpecificationProfile;
  parts: ComponentPart[];
  sources: SourceReference[];
  assemblySequence: AssemblyStep[];
}

export interface ModelLoadReport {
  vehicleId: string;
  format: 'procedural' | 'glb' | 'gltf';
  totalMeshes: number;
  mappedPartIds: string[];
  unmappedMeshNames: string[];
  isSingleFusedMesh: boolean;
  warnings: string[];
}
