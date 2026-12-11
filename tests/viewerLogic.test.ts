import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PROTOTYPE_MOTORCYCLE } from '../src/data/vehicles/prototypeMotorcycle';
import { PROTOTYPE_CAR } from '../src/data/vehicles/prototypeCar';
import { buildProceduralVehicle } from '../src/viewer/proceduralVehicles';
import {
  applyVisualStateToPartGroups,
  computeTargetPosition,
  resolvePartIdFromObject,
} from '../src/viewer/sceneController';
import {
  inspectLoadedSceneGraph,
  validateModelAssetUrl,
} from '../src/viewer/gltfLoader';
import { useViewerStore } from '../src/store/useViewerStore';

describe('3D Procedural Vehicle & Visual Mode Integrity', () => {
  it('builds all 13 named component groups for the motorcycle including brakingSystem', () => {
    const { partGroups, report } = buildProceduralVehicle(PROTOTYPE_MOTORCYCLE);
    expect(Object.keys(partGroups)).toHaveLength(13);
    expect(partGroups.brakingSystem).toBeDefined();
    expect(report.isSingleFusedMesh).toBe(false);
    expect(report.mappedPartIds).toContain('engine');
  });

  it('builds all 12 named component groups for the conceptual EV car', () => {
    const { partGroups, report } = buildProceduralVehicle(PROTOTYPE_CAR);
    expect(Object.keys(partGroups)).toHaveLength(12);
    expect(report.mappedPartIds).toContain('batteryPack');
  });

  it('restores exact base materials after toggling X-Ray and Blueprint repeatedly without leaks', () => {
    const { partGroups } = buildProceduralVehicle(PROTOTYPE_MOTORCYCLE);
    const cache = new Map();

    const getTankMesh = () => partGroups.tank.children[0] as THREE.Mesh;
    const originalTankMaterial = getTankMesh().userData.baseMat as THREE.Material;

    // Toggle X-Ray on
    applyVisualStateToPartGroups(
      partGroups,
      PROTOTYPE_MOTORCYCLE,
      {
        visualMode: 'xray',
        exploded: false,
        selectedPartId: 'engine',
        assemblyMode: false,
        assemblyStepIndex: 0,
      },
      cache
    );
    expect((getTankMesh().material as THREE.MeshStandardMaterial).transparent).toBe(true);
    expect((getTankMesh().material as THREE.MeshStandardMaterial).opacity).toBeLessThan(0.2);

    // Toggle Blueprint on
    applyVisualStateToPartGroups(
      partGroups,
      PROTOTYPE_MOTORCYCLE,
      {
        visualMode: 'blueprint',
        exploded: false,
        selectedPartId: 'engine',
        assemblyMode: false,
        assemblyStepIndex: 0,
      },
      cache
    );
    expect((getTankMesh().material as THREE.MeshStandardMaterial).wireframe).toBe(true);

    // Restore Normal mode multiple times and check cache size stays bounded
    const cacheSizeAfterModes = cache.size;
    for (let i = 0; i < 5; i++) {
      applyVisualStateToPartGroups(
        partGroups,
        PROTOTYPE_MOTORCYCLE,
        {
          visualMode: 'normal',
          exploded: false,
          selectedPartId: 'engine',
          assemblyMode: false,
          assemblyStepIndex: 0,
        },
        cache
      );
    }

    expect(getTankMesh().material).toBe(originalTankMaterial);
    expect(cache.size).toBe(cacheSizeAfterModes);
  });

  it('computes non-accumulating exploded offsets and restores exact base positions', () => {
    const base = new THREE.Vector3(0, 0, 0);
    const offset: [number, number, number] = [0, 1.0, 0];

    const explodedPos1 = computeTargetPosition(base, offset, 1);
    const explodedPos2 = computeTargetPosition(base, offset, 1);
    const resetPos = computeTargetPosition(base, offset, 0);

    expect(explodedPos1.y).toBeCloseTo(0.65);
    expect(explodedPos2.y).toBeCloseTo(explodedPos1.y);
    expect(resetPos.equals(base)).toBe(true);
  });

  it('resolves partId from nested raycast hit objects safely', () => {
    const group = new THREE.Group();
    group.userData.partId = 'engine';
    const childMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    group.add(childMesh);

    expect(resolvePartIdFromObject(childMesh)).toBe('engine');
    expect(resolvePartIdFromObject(new THREE.Mesh())).toBeNull();
  });
});

describe('GLTF Asset Validation & Scene Graph Inspection', () => {
  it('blocks untrusted remote URLs, path traversal, and non-glb extensions', () => {
    expect(validateModelAssetUrl('/models/bike.glb').valid).toBe(true);
    expect(validateModelAssetUrl('https://evil.example.com/bike.glb').valid).toBe(false);
    expect(validateModelAssetUrl('/models/../secret.glb').valid).toBe(false);
    expect(validateModelAssetUrl('/models/script.exe').valid).toBe(false);
  });

  it('flags a single fused mesh with a Blender preparation warning', () => {
    const fusedScene = new THREE.Group();
    const singleMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    singleMesh.name = 'unseparated_bike_body';
    fusedScene.add(singleMesh);

    const { report } = inspectLoadedSceneGraph(fusedScene, PROTOTYPE_MOTORCYCLE);
    expect(report.isSingleFusedMesh).toBe(true);
    expect(report.warnings.some((w) => w.includes('single fused mesh'))).toBe(true);
  });
});

describe('Zustand Viewer Store State & Mode Toggles', () => {
  it('toggles modes, syncs assembly steps, and resets cleanly', () => {
    const store = useViewerStore.getState();
    store.setVehicleId('proto-street-bike-v1');

    store.toggleXRay();
    expect(useViewerStore.getState().visualMode).toBe('xray');

    store.toggleBlueprint();
    expect(useViewerStore.getState().visualMode).toBe('blueprint');

    store.toggleBlueprint();
    expect(useViewerStore.getState().visualMode).toBe('normal');

    store.toggleExploded();
    expect(useViewerStore.getState().exploded).toBe(true);

    store.toggleAssemblyMode();
    expect(useViewerStore.getState().assemblyMode).toBe(true);
    expect(useViewerStore.getState().exploded).toBe(false);

    store.nextAssemblyStep();
    expect(useViewerStore.getState().assemblyStepIndex).toBe(1);

    store.resetModel();
    expect(useViewerStore.getState().visualMode).toBe('normal');
    expect(useViewerStore.getState().exploded).toBe(false);
    expect(useViewerStore.getState().assemblyMode).toBe(false);
  });
});
