import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { resolveApiAssetUrl } from '../services/apiClient';
import { ModelLoadReport, VehicleDefinition } from '../types/vehicle';

const ALLOWED_EXTENSIONS = ['.glb', '.gltf'];
const MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MB client safety cap

function getTrustedOrigins(): string[] {
  const origins = [window.location.origin];
  try {
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
    const apiOrigin = new URL(apiBase, window.location.origin).origin;
    if (!origins.includes(apiOrigin)) {
      origins.push(apiOrigin);
    }
  } catch {
    // ignore malformed env
  }
  return origins;
}

export function validateModelAssetUrl(rawUrl: string): { valid: boolean; reason?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'Empty model URL.' };
  }

  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase().split('?')[0];

  if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return {
      valid: false,
      reason: 'Only .glb and .gltf model formats are permitted.',
    };
  }

  // Restrict to relative local assets (/models/..., /api/assets/...) or trusted backend API origin.
  if (trimmed.startsWith('/')) {
    if (trimmed.includes('..')) {
      return { valid: false, reason: 'Path traversal sequences are not permitted.' };
    }
    return { valid: true };
  }

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (!getTrustedOrigins().includes(parsed.origin)) {
      return {
        valid: false,
        reason: 'Cross-origin model URLs are blocked for asset security.',
      };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'Malformed model URL.' };
  }
}

export function inspectLoadedSceneGraph(
  sceneRoot: THREE.Object3D,
  vehicle: VehicleDefinition
): {
  partGroups: Record<string, THREE.Object3D>;
  report: ModelLoadReport;
} {
  const meshNameToPartId = new Map<string, string>();
  vehicle.parts.forEach((part) => {
    part.meshNames.forEach((name) => meshNameToPartId.set(name.toLowerCase(), part.id));
    meshNameToPartId.set(part.id.toLowerCase(), part.id);
  });

  const partGroups: Record<string, THREE.Object3D> = {};
  const mappedSet = new Set<string>();
  const unmappedMeshNames: string[] = [];
  let totalMeshes = 0;

  sceneRoot.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      totalMeshes += 1;
      const mesh = node as THREE.Mesh;
      mesh.userData.baseMat = mesh.material;

      let matchedPartId: string | undefined;
      let matchedNode: THREE.Object3D | null = null;
      let cursor: THREE.Object3D | null = mesh;

      while (cursor && !matchedPartId) {
        const key = (cursor.name || '').trim().toLowerCase();
        if (key && meshNameToPartId.has(key)) {
          matchedPartId = meshNameToPartId.get(key);
          matchedNode = cursor;
        }
        cursor = cursor.parent;
      }

      if (matchedPartId && matchedNode) {
        mesh.userData.partId = matchedPartId;
        matchedNode.userData.partId = matchedPartId;
        if (!matchedNode.userData.basePosition) {
          matchedNode.userData.basePosition = matchedNode.position.clone();
        }
        mappedSet.add(matchedPartId);

        if (!partGroups[matchedPartId]) {
          partGroups[matchedPartId] = matchedNode;
        } else if (partGroups[matchedPartId] !== matchedNode) {
          // Multiple separate nodes map to the same partId: bundle under a shared wrapper group in place
          const existing = partGroups[matchedPartId];
          if (!existing.userData.isMultiNodeWrapper) {
            const wrapper = new THREE.Group();
            wrapper.name = `${matchedPartId}_group`;
            wrapper.userData.partId = matchedPartId;
            wrapper.userData.isMultiNodeWrapper = true;
            wrapper.userData.basePosition = new THREE.Vector3(0, 0, 0);
            wrapper.userData.childNodes = [existing, matchedNode];
            partGroups[matchedPartId] = wrapper;
          } else {
            const list = existing.userData.childNodes as THREE.Object3D[];
            if (!list.includes(matchedNode)) {
              list.push(matchedNode);
            }
          }
        }
      } else {
        unmappedMeshNames.push(mesh.name || `unnamed_mesh_${totalMeshes}`);
      }
    }
  });

  const isSingleFusedMesh = totalMeshes <= 1;
  const warnings: string[] = [];
  if (isSingleFusedMesh) {
    warnings.push(
      'This model contains a single fused mesh. Individual component selection and exploded view require separating named nodes in Blender (see docs/BLENDER_ASSET_WORKFLOW.md).'
    );
  }
  if (unmappedMeshNames.length > 0) {
    warnings.push(
      `${unmappedMeshNames.length} mesh node(s) did not match vehicle part IDs.`
    );
  }

  return {
    partGroups,
    report: {
      vehicleId: vehicle.id,
      format: vehicle.assetFormat === 'gltf' ? 'gltf' : 'glb',
      totalMeshes,
      mappedPartIds: Array.from(mappedSet),
      unmappedMeshNames,
      isSingleFusedMesh,
      warnings,
    },
  };
}

export async function loadGltfVehicleModel(
  vehicle: VehicleDefinition,
  onProgress?: (percent: number) => void
): Promise<{
  root: THREE.Group;
  partGroups: Record<string, THREE.Object3D>;
  report: ModelLoadReport;
}> {
  if (!vehicle.assetUrl) {
    throw new Error('No GLB/glTF asset URL configured for this vehicle.');
  }

  const validation = validateModelAssetUrl(vehicle.assetUrl);
  if (!validation.valid) {
    throw new Error(validation.reason || 'Invalid model asset URL.');
  }

  const resolvedAssetUrl = resolveApiAssetUrl(vehicle.assetUrl) || vehicle.assetUrl;

  try {
    const headResp = await fetch(resolvedAssetUrl, { method: 'HEAD' });
    if (!headResp.ok) {
      throw new Error(`Model file could not be fetched (HTTP ${headResp.status}).`);
    }
    const len = Number(headResp.headers.get('content-length') || 0);
    if (len > MAX_ASSET_BYTES) {
      throw new Error('Model asset exceeds the 50 MB client safety limit.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('HTTP')) {
      throw err;
    }
  }

  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(
      resolvedAssetUrl,
      (gltf) => {
        const root = new THREE.Group();
        root.name = vehicle.id;
        root.add(gltf.scene);

        const { partGroups, report } = inspectLoadedSceneGraph(gltf.scene, vehicle);
        resolve({ root, partGroups, report });
      },
      (progress) => {
        if (onProgress && progress.total > 0) {
          onProgress(Math.round((progress.loaded / progress.total) * 100));
        }
      },
      (error) => {
        reject(
          error instanceof Error
            ? error
            : new Error('Failed to parse GLB/glTF 3D model.')
        );
      }
    );
  });
}
