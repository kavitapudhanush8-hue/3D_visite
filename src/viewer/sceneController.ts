import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CameraPreset,
  ComponentPart,
  ModelLoadReport,
  VehicleDefinition,
  VisualMode,
} from '../types/vehicle';
import { buildProceduralVehicle } from './proceduralVehicles';
import { loadGltfVehicleModel } from './gltfLoader';
import { ControlMode, GestureCommand } from '../gestures/types';
import { applyGestureCommandToScene } from '../gestures/VehicleGestureController';

export interface SceneVisualOptions {
  visualMode: VisualMode;
  exploded: boolean;
  explodeIntensity?: number;
  isolated?: boolean;
  hiddenPartIds?: string[];
  selectedPartId: string | null;
  assemblyMode: boolean;
  assemblyStepIndex: number;
}

interface DerivedMaterialBundle {
  base: THREE.Material;
  normalSelected: THREE.Material;
  xrayBody: THREE.Material;
  xrayBodySelected: THREE.Material;
  blueprint: THREE.Material;
  blueprintSelected: THREE.Material;
  assemblyGhost: THREE.Material;
}

const EXPLODE_SCALE = 0.65;

export function resolvePartIdFromObject(obj: THREE.Object3D | null): string | null {
  let cursor: THREE.Object3D | null = obj;
  while (cursor) {
    if (typeof cursor.userData?.partId === 'string') {
      return cursor.userData.partId;
    }
    cursor = cursor.parent;
  }
  return null;
}

export function computeTargetPosition(
  basePosition: THREE.Vector3,
  explodeOffset: [number, number, number],
  progress: number
): THREE.Vector3 {
  return new THREE.Vector3(
    basePosition.x + explodeOffset[0] * EXPLODE_SCALE * progress,
    basePosition.y + explodeOffset[1] * EXPLODE_SCALE * progress,
    basePosition.z + explodeOffset[2] * EXPLODE_SCALE * progress
  );
}

function getOrCreateBundle(
  mesh: THREE.Mesh,
  cache: Map<THREE.Material, DerivedMaterialBundle>
): DerivedMaterialBundle {
  const base = (mesh.userData.baseMat as THREE.Material) || (mesh.material as THREE.Material);
  mesh.userData.baseMat = base;

  const existing = cache.get(base);
  if (existing) {
    return existing;
  }

  const cloneWith = (
    mutator: (mat: THREE.MeshStandardMaterial) => void
  ): THREE.Material => {
    const cloned = base.clone();
    if (cloned instanceof THREE.MeshStandardMaterial) {
      mutator(cloned);
    }
    return cloned;
  };

  const bundle: DerivedMaterialBundle = {
    base,
    normalSelected: cloneWith((m) => {
      m.emissive.setHex(0x00bfff);
      m.emissiveIntensity = 0.65;
    }),
    xrayBody: cloneWith((m) => {
      m.transparent = true;
      m.opacity = 0.13;
      m.depthWrite = false;
    }),
    xrayBodySelected: cloneWith((m) => {
      m.transparent = true;
      m.opacity = 0.28;
      m.depthWrite = false;
      m.emissive.setHex(0x00bfff);
      m.emissiveIntensity = 0.65;
    }),
    blueprint: cloneWith((m) => {
      m.wireframe = true;
      m.color.setHex(0x39cfff);
      m.emissive.setHex(0x063b55);
      m.emissiveIntensity = 0.45;
    }),
    blueprintSelected: cloneWith((m) => {
      m.wireframe = true;
      m.color.setHex(0x88eeff);
      m.emissive.setHex(0x00bfff);
      m.emissiveIntensity = 0.9;
    }),
    assemblyGhost: cloneWith((m) => {
      m.transparent = true;
      m.opacity = 0.1;
      m.depthWrite = false;
    }),
  };

  cache.set(base, bundle);
  return bundle;
}

function getTargetNodes(entry: THREE.Object3D): THREE.Object3D[] {
  if (
    entry.userData?.isMultiNodeWrapper &&
    Array.isArray(entry.userData.childNodes)
  ) {
    return entry.userData.childNodes as THREE.Object3D[];
  }
  return [entry];
}

function isObjectVisibleInHierarchy(obj: THREE.Object3D | null): boolean {
  let cursor: THREE.Object3D | null = obj;
  while (cursor) {
    if (!cursor.visible) {
      return false;
    }
    cursor = cursor.parent;
  }
  return true;
}

export function applyVisualStateToPartGroups(
  partGroups: Record<string, THREE.Object3D>,
  vehicle: VehicleDefinition,
  options: SceneVisualOptions,
  materialCache: Map<THREE.Material, DerivedMaterialBundle>
): void {
  const partMap = new Map<string, ComponentPart>(
    vehicle.parts.map((p) => [p.id, p])
  );
  const hiddenSet = new Set(options.hiddenPartIds ?? []);

  const installedInAssembly = new Set<string>();
  if (options.assemblyMode) {
    vehicle.assemblySequence.forEach((step, idx) => {
      if (idx <= options.assemblyStepIndex) {
        installedInAssembly.add(step.partId);
      }
    });
  }

  Object.entries(partGroups).forEach(([partId, group]) => {
    const part = partMap.get(partId);
    const isBody = part?.kind === 'body';
    const isSelected = partId === options.selectedPartId;
    const isVisible =
      !hiddenSet.has(partId) &&
      (!options.isolated || !options.selectedPartId || isSelected);
    const isAssemblyGhost =
      options.assemblyMode && !installedInAssembly.has(partId);

    getTargetNodes(group).forEach((targetNode) => {
      targetNode.traverse((node) => {
        if (!(node as THREE.Mesh).isMesh) {
          return;
        }
        const ownerPartId = resolvePartIdFromObject(node);
        if (ownerPartId && ownerPartId !== partId) {
          return;
        }

        const mesh = node as THREE.Mesh;
        mesh.visible = isVisible;
        const bundle = getOrCreateBundle(mesh, materialCache);

        if (isAssemblyGhost) {
          mesh.material = bundle.assemblyGhost;
          return;
        }

        if (options.visualMode === 'blueprint') {
          mesh.material = isSelected ? bundle.blueprintSelected : bundle.blueprint;
          return;
        }

        if (options.visualMode === 'xray' && isBody) {
          mesh.material = isSelected ? bundle.xrayBodySelected : bundle.xrayBody;
          return;
        }

        mesh.material = isSelected ? bundle.normalSelected : bundle.base;
      });
    });
  });
}

export class SceneController {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver;
  private rafId = 0;

  private activeVehicle: VehicleDefinition;
  private activeRoot: THREE.Group | null = null;
  private partGroups: Record<string, THREE.Object3D> = {};
  private materialCache = new Map<THREE.Material, DerivedMaterialBundle>();

  private explodeProgress = 0;
  private targetExplodeProgress = 0;
  private reducedMotion = false;
  private visualOptions: SceneVisualOptions = {
    visualMode: 'normal',
    exploded: false,
    explodeIntensity: 0,
    isolated: false,
    hiddenPartIds: [],
    selectedPartId: 'engine',
    assemblyMode: false,
    assemblyStepIndex: 0,
  };

  private pointerDownPos: { x: number; y: number } | null = null;
  private onSelectPart: (partId: string) => void;
  private onCameraHud?: (coords: [number, number, number]) => void;
  private lastHudUpdate = 0;

  constructor(
    container: HTMLElement,
    initialVehicle: VehicleDefinition,
    callbacks: {
      onSelectPart: (partId: string) => void;
      onCameraHud?: (coords: [number, number, number]) => void;
    }
  ) {
    this.container = container;
    this.activeVehicle = initialVehicle;
    this.onSelectPart = callbacks.onSelectPart;
    this.onCameraHud = callbacks.onCameraHud;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07111d);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(4.8, 3.1, 6.8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0x8edfff, 0x102033, 2));
    const keyLight = new THREE.DirectionalLight(0xbdeaff, 2.5);
    keyLight.position.set(3, 6, 5);
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x00bfff, 20, 12);
    rimLight.position.set(-3, 3, -3);
    this.scene.add(rimLight);

    const grid = new THREE.GridHelper(16, 32, 0x12617b, 0x123047);
    grid.position.y = -0.02;
    this.scene.add(grid);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.15, 0);
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 16;

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(container);

    this.animate();
  }

  public async loadVehicle(
    vehicle: VehicleDefinition,
    onProgress?: (pct: number) => void
  ): Promise<ModelLoadReport> {
    this.disposeActiveVehicle();
    this.activeVehicle = vehicle;

    if (!vehicle.modelAvailable || vehicle.assetFormat === 'unavailable') {
      return {
        vehicleId: vehicle.id,
        format: 'glb',
        totalMeshes: 0,
        mappedPartIds: [],
        unmappedMeshNames: [],
        isSingleFusedMesh: false,
        warnings: [
          'No verified 3D model asset is attached for this vehicle entry yet.',
        ],
      };
    }

    const loaded =
      vehicle.assetFormat !== 'procedural' && vehicle.assetUrl
        ? await loadGltfVehicleModel(vehicle, onProgress)
        : buildProceduralVehicle(vehicle);

    this.activeRoot = loaded.root;
    this.partGroups = loaded.partGroups;
    this.scene.add(this.activeRoot);

    this.explodeProgress = this.targetExplodeProgress;
    this.applyExplodeTransforms();
    this.applyVisualOptions(this.visualOptions);

    return loaded.report;
  }

  public applyVisualOptions(options: SceneVisualOptions): void {
    this.visualOptions = options;
    const rawIntensity =
      typeof options.explodeIntensity === 'number'
        ? options.explodeIntensity
        : options.exploded
          ? 100
          : 0;
    this.targetExplodeProgress = Math.max(0, Math.min(1, rawIntensity / 100));
    if (this.reducedMotion) {
      this.explodeProgress = this.targetExplodeProgress;
      this.applyExplodeTransforms();
    }
    applyVisualStateToPartGroups(
      this.partGroups,
      this.activeVehicle,
      options,
      this.materialCache
    );
  }

  public setCameraPreset(preset: CameraPreset): void {
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    const isCar = this.activeVehicle.category === 'car';
    const center = new THREE.Vector3(0, isCar ? 0.85 : 1.15, 0);
    let radius = isCar ? 3.2 : 2.9;

    if (this.activeRoot) {
      const box = new THREE.Box3().setFromObject(this.activeRoot);
      if (!box.isEmpty()) {
        box.getCenter(center);
        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);
        radius = Math.max(sphere.radius, 1.8);
      }
    }

    if (preset === 'front') {
      this.camera.position.set(0, center.y + 0.35, radius * 2.35);
    } else if (preset === 'side') {
      this.camera.position.set(radius * 2.35, center.y + 0.25, 0.01);
    } else if (preset === 'top') {
      this.camera.position.set(0.01, center.y + radius * 2.55, 0.35);
    } else {
      this.camera.position.set(isCar ? 5.6 : 4.8, isCar ? 3.2 : 3.1, isCar ? 7.2 : 6.8);
    }

    this.controls.target.copy(center);
    this.controls.update();
    this.controls.enableDamping = prevDamping;

    if (this.onCameraHud) {
      this.onCameraHud([
        Number(this.camera.position.x.toFixed(1)),
        Number(this.camera.position.y.toFixed(1)),
        Number(this.camera.position.z.toFixed(1)),
      ]);
    }
  }

  public focusOnSelectedPart(partId: string | null): void {
    if (!partId || !this.partGroups[partId]) {
      this.resetCamera();
      return;
    }

    const box = new THREE.Box3();
    getTargetNodes(this.partGroups[partId]).forEach((node) => {
      box.expandByObject(node);
    });
    if (box.isEmpty()) {
      this.resetCamera();
      return;
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.001) {
      dir.set(0.65, 0.4, 0.7).normalize();
    }

    const distance = Math.max(size.length() * 1.9, this.controls.minDistance);
    this.camera.position.copy(center).addScaledVector(dir, distance);
    this.controls.target.copy(center);
    this.controls.update();
    this.controls.enableDamping = prevDamping;

    if (this.onCameraHud) {
      this.onCameraHud([
        Number(this.camera.position.x.toFixed(1)),
        Number(this.camera.position.y.toFixed(1)),
        Number(this.camera.position.z.toFixed(1)),
      ]);
    }
  }

  public resetCamera(): void {
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    const isCar = this.activeVehicle.category === 'car';
    this.camera.position.set(isCar ? 5.6 : 4.8, isCar ? 3.2 : 3.1, isCar ? 7.2 : 6.8);
    this.controls.target.set(0, isCar ? 0.85 : 1.15, 0);
    this.controls.update();

    this.controls.enableDamping = prevDamping;
    if (this.onCameraHud) {
      this.onCameraHud([
        Number(this.camera.position.x.toFixed(1)),
        Number(this.camera.position.y.toFixed(1)),
        Number(this.camera.position.z.toFixed(1)),
      ]);
    }
  }

  public resetModel(): void {
    this.explodeProgress = 0;
    this.targetExplodeProgress = 0;
    if (this.activeRoot) {
      this.activeRoot.rotation.set(0, 0, 0);
      this.activeRoot.position.set(0, 0, 0);
    }
    this.applyExplodeTransforms();
  }

  public setControlMode(mode: ControlMode): void {
    this.controls.enabled = mode !== 'gesture';
  }

  public applyGestureCommand(cmd: GestureCommand): void {
    applyGestureCommandToScene(
      this.activeRoot,
      this.camera,
      this.controls,
      cmd,
      {
        onResetAll: () => {
          this.resetModel();
          this.resetCamera();
        },
        onSelectAtScreenPoint: (normX, normY) => {
          this.selectAtNormalizedPoint(normX, normY);
        },
        onAdjustExplode: (delta) => {
          this.targetExplodeProgress = Math.max(
            0,
            Math.min(1, this.targetExplodeProgress + delta)
          );
          if (this.reducedMotion) {
            this.explodeProgress = this.targetExplodeProgress;
            this.applyExplodeTransforms();
          }
        },
      }
    );
  }

  public selectAtNormalizedPoint(normX: number, normY: number): void {
    this.pointer.x = normX * 2 - 1;
    this.pointer.y = -(normY * 2 - 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const rayTargets = Object.values(this.partGroups).flatMap(getTargetNodes);
    const hits = this.raycaster
      .intersectObjects(rayTargets, true)
      .filter((hit) => hit.object.visible && isObjectVisibleInHierarchy(hit.object));
    if (hits.length > 0) {
      const partId = resolvePartIdFromObject(hits[0].object);
      if (partId) {
        this.onSelectPart(partId);
      }
    }
  }

  private applyExplodeTransforms(): void {
    const partMap = new Map(this.activeVehicle.parts.map((p) => [p.id, p]));
    Object.entries(this.partGroups).forEach(([partId, group]) => {
      const part = partMap.get(partId);
      const offset: [number, number, number] = part?.explodeOffset ?? [0, 0, 0];
      getTargetNodes(group).forEach((node) => {
        if (!node.userData.basePosition) {
          node.userData.basePosition = node.position.clone();
        }
        const basePos = node.userData.basePosition as THREE.Vector3;
        const nextPos = computeTargetPosition(basePos, offset, this.explodeProgress);
        node.position.copy(nextPos);
      });
    });
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.pointerDownPos) {
      return;
    }
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    this.pointerDownPos = null;

    // Ignore orbit/pan drags (> 6px pointer movement)
    if (Math.hypot(dx, dy) > 6) {
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const rayTargets = Object.values(this.partGroups).flatMap(getTargetNodes);
    const hits = this.raycaster
      .intersectObjects(rayTargets, true)
      .filter((hit) => hit.object.visible && isObjectVisibleInHierarchy(hit.object));
    if (hits.length > 0) {
      const partId = resolvePartIdFromObject(hits[0].object);
      if (partId) {
        this.onSelectPart(partId);
      }
    }
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) {
      return;
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);

    if (Math.abs(this.targetExplodeProgress - this.explodeProgress) > 0.002) {
      this.explodeProgress += (this.targetExplodeProgress - this.explodeProgress) * 0.14;
      if (Math.abs(this.targetExplodeProgress - this.explodeProgress) <= 0.002) {
        this.explodeProgress = this.targetExplodeProgress;
      }
      this.applyExplodeTransforms();
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.onCameraHud) {
      const now = performance.now();
      if (now - this.lastHudUpdate > 120) {
        this.lastHudUpdate = now;
        this.onCameraHud([
          Number(this.camera.position.x.toFixed(1)),
          Number(this.camera.position.y.toFixed(1)),
          Number(this.camera.position.z.toFixed(1)),
        ]);
      }
    }
  };

  private disposeActiveVehicle(): void {
    this.materialCache.forEach((bundle) => {
      bundle.normalSelected.dispose();
      bundle.xrayBody.dispose();
      bundle.xrayBodySelected.dispose();
      bundle.blueprint.dispose();
      bundle.blueprintSelected.dispose();
      bundle.assemblyGhost.dispose();
      bundle.base.dispose();
    });
    this.materialCache.clear();

    if (this.activeRoot) {
      this.activeRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      this.scene.remove(this.activeRoot);
      this.activeRoot = null;
    }
    this.partGroups = {};
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.disposeActiveVehicle();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
