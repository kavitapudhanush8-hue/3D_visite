import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ComponentMapping, VehicleMetadata } from "../config/types";

export interface LoadedAssembly {
  assemblyId: string;
  root: THREE.Group;
  meshes: THREE.Mesh[];
  meshIndex: Map<string, THREE.Mesh[]>;
  url: string;
}

export interface VehicleLoadResult {
  vehicleId: string;
  root: THREE.Group;
  assemblies: Map<string, LoadedAssembly>;
  componentMeshes: Map<string, THREE.Mesh[]>;
}

const loader = new GLTFLoader();

function indexMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  const meshIndex = new Map<string, THREE.Mesh[]>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    meshes.push(node);
    const key = node.name || "UnnamedMesh";
    const matches = meshIndex.get(key) ?? [];
    matches.push(node);
    meshIndex.set(key, matches);
    node.castShadow = true;
    node.receiveShadow = true;
  });
  return { meshes, meshIndex };
}

export async function loadVehicleAssemblies(
  metadata: VehicleMetadata,
  options: { assemblyIds?: string[]; onProgress?: (assemblyId: string, loaded: number, total: number) => void } = {},
): Promise<VehicleLoadResult> {
  const sceneRoot = new THREE.Group();
  sceneRoot.name = `${metadata.vehicle.id}_VehicleRoot`;
  const assemblies = new Map<string, LoadedAssembly>();
  const componentMeshes = new Map<string, THREE.Mesh[]>();
  const requested = options.assemblyIds
    ? metadata.assemblies.filter(a => options.assemblyIds!.includes(a.id))
    : metadata.assemblies;

  for (const assembly of requested) {
    if (assembly.status !== "ready") continue;

    const gltf = await loader.loadAsync(
      assembly.modelPath,
      (event) => options.onProgress?.(assembly.id, event.loaded, event.total || 0),
    );

    const root = gltf.scene;
    root.name = `${assembly.id}_Assembly`;
    const { meshes, meshIndex } = indexMeshes(root);
    if (meshes.length === 0) {
      throw new Error(`Assembly "${assembly.id}" loaded without any mesh nodes: ${assembly.modelPath}`);
    }

    sceneRoot.add(root);
    assemblies.set(assembly.id, {
      assemblyId: assembly.id, root, meshes, meshIndex, url: assembly.modelPath,
    });
  }

  for (const component of metadata.components) {
    const assembly = assemblies.get(component.assemblyId);
    if (!assembly) continue;
    const matches = component.meshNames.flatMap(name => assembly.meshIndex.get(name) ?? []);
    if (matches.length) componentMeshes.set(component.id, matches);
  }

  return { vehicleId: metadata.vehicle.id, root: sceneRoot, assemblies, componentMeshes };
}

export function setComponentSelected(
  result: VehicleLoadResult,
  componentId: string,
  selected: boolean,
  highlightColor = 0x19c9f2,
): void {
  const meshes = result.componentMeshes.get(componentId) ?? [];
  for (const mesh of meshes) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!("emissive" in material)) continue;
      const standard = material as THREE.MeshStandardMaterial;
      standard.emissive.setHex(selected ? highlightColor : 0x000000);
      standard.emissiveIntensity = selected ? 0.35 : 0;
    }
  }
}

export function setVehicleXRay(result: VehicleLoadResult, enabled: boolean, opacity = 0.25): void {
  result.root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      material.transparent = enabled;
      material.opacity = enabled ? opacity : 1;
      material.depthWrite = !enabled;
      material.needsUpdate = true;
    }
  });
}

export function disposeVehicleLoad(result: VehicleLoadResult): void {
  result.root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
  result.root.removeFromParent();
}
