export type VehicleCategory = 'motorcycle' | 'car';

export type AccuracyStatus = 'illustrative' | 'verified' | 'partial';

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
  make: string;
  model: string;
  year: number | null;
  variant: string | null;
  displayName: string;
  accuracy: AccuracyStatus;
  accuracyNote: string;
  assetUrl: string | null;
  assetFormat: 'procedural' | 'glb' | 'gltf';
  scaleLabel: string;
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
