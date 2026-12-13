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
    expect(validateModelAssetUrl('/api/assets/files/yamaha-r15/abc.glb').valid).toBe(true);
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

  it('binds real scene-graph nodes for multi-node GLB components and toggles visibility', () => {
    const glbScene = new THREE.Group();
    const engineNode = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    engineNode.name = 'engine';
    const wheelL = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    wheelL.name = 'frontWheel';
    const tankNode = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    tankNode.name = 'tank';
    const tankBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      new THREE.MeshStandardMaterial()
    );
    tankBadge.name = 'tank';
    glbScene.add(engineNode, wheelL, tankNode, tankBadge);

    const { partGroups, report } = inspectLoadedSceneGraph(glbScene, PROTOTYPE_MOTORCYCLE);
    expect(report.mappedPartIds).toContain('engine');
    expect(report.mappedPartIds).toContain('tank');
    expect(partGroups.engine).toBe(engineNode);
    expect(partGroups.tank.userData.isMultiNodeWrapper).toBe(true);

    const cache = new Map();
    applyVisualStateToPartGroups(
      partGroups,
      PROTOTYPE_MOTORCYCLE,
      {
        visualMode: 'normal',
        exploded: false,
        explodeIntensity: 0,
        isolated: true,
        hiddenPartIds: [],
        selectedPartId: 'engine',
        assemblyMode: false,
        assemblyStepIndex: 0,
      },
      cache
    );

    expect(engineNode.visible).toBe(true);
    expect(tankNode.visible).toBe(false);
    expect(tankBadge.visible).toBe(false);

    // Restore visibility & test explicit hide
    applyVisualStateToPartGroups(
      partGroups,
      PROTOTYPE_MOTORCYCLE,
      {
        visualMode: 'normal',
        exploded: false,
        explodeIntensity: 0,
        isolated: false,
        hiddenPartIds: ['tank'],
        selectedPartId: 'engine',
        assemblyMode: false,
        assemblyStepIndex: 0,
      },
      cache
    );

    expect(engineNode.visible).toBe(true);
    expect(tankNode.visible).toBe(false);
    expect(tankBadge.visible).toBe(false);
  });
});

describe('Zustand Viewer Store State & Mode Toggles', () => {
  it('toggles modes, syncs assembly steps, Milestone 4 workspace states, and resets cleanly', () => {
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
    expect(useViewerStore.getState().explodeIntensity).toBe(100);

    store.setExplodeIntensity(45);
    expect(useViewerStore.getState().explodeIntensity).toBe(45);
    expect(useViewerStore.getState().exploded).toBe(true);

    store.toggleIsolate();
    expect(useViewerStore.getState().isolated).toBe(true);

    store.togglePartVisibility('tank');
    expect(useViewerStore.getState().hiddenPartIds).toContain('tank');
    store.showAllParts();
    expect(useViewerStore.getState().hiddenPartIds).toHaveLength(0);

    store.setCameraPreset('side');
    expect(useViewerStore.getState().cameraPreset).toBe('side');

    store.toggleAssemblyMode();
    expect(useViewerStore.getState().assemblyMode).toBe(true);
    expect(useViewerStore.getState().exploded).toBe(false);

    store.nextAssemblyStep();
    expect(useViewerStore.getState().assemblyStepIndex).toBe(1);

    store.resetModel();
    expect(useViewerStore.getState().visualMode).toBe('normal');
    expect(useViewerStore.getState().exploded).toBe(false);
    expect(useViewerStore.getState().explodeIntensity).toBe(0);
    expect(useViewerStore.getState().isolated).toBe(false);
    expect(useViewerStore.getState().assemblyMode).toBe(false);
  });
});
