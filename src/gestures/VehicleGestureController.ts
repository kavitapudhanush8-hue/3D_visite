import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clamp } from './GestureSmoothing';
import { GestureCommand } from './types';

const MIN_PITCH = -0.65;
const MAX_PITCH = 0.85;
const MAX_TRANSLATE_X = 2.5;
const MAX_TRANSLATE_Y = 1.8;

export interface GestureSceneHooks {
  onResetAll: () => void;
  onSelectAtScreenPoint?: (normX: number, normY: number) => void;
  onAdjustExplode?: (delta: number) => void;
}

export function applyGestureCommandToScene(
  vehicleRoot: THREE.Object3D | null,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  cmd: GestureCommand,
  hooks: GestureSceneHooks | (() => void)
): void {
  const callbacks: GestureSceneHooks =
    typeof hooks === 'function' ? { onResetAll: hooks } : hooks;

  if (cmd.triggerReset) {
    if (vehicleRoot) {
      vehicleRoot.rotation.set(0, 0, 0);
      vehicleRoot.position.set(0, 0, 0);
    }
    callbacks.onResetAll();
    return;
  }

  if (cmd.paused) {
    return;
  }

  if (cmd.triggerSelect && cmd.aimCursor && callbacks.onSelectAtScreenPoint) {
    callbacks.onSelectAtScreenPoint(cmd.aimCursor.x, cmd.aimCursor.y);
  }

  if (cmd.explodeDelta !== 0 && callbacks.onAdjustExplode) {
    callbacks.onAdjustExplode(cmd.explodeDelta);
  }

  if (vehicleRoot) {
    if (cmd.rotateYaw !== 0 || cmd.rotatePitch !== 0) {
      vehicleRoot.rotation.y += cmd.rotateYaw;
      vehicleRoot.rotation.x = clamp(
        vehicleRoot.rotation.x + cmd.rotatePitch,
        MIN_PITCH,
        MAX_PITCH
      );
    }

    if (cmd.translateX !== 0 || cmd.translateY !== 0) {
      vehicleRoot.position.x = clamp(
        vehicleRoot.position.x + cmd.translateX,
        -MAX_TRANSLATE_X,
        MAX_TRANSLATE_X
      );
      vehicleRoot.position.y = clamp(
        vehicleRoot.position.y + cmd.translateY,
        -0.4,
        MAX_TRANSLATE_Y
      );
    }
  }

  if (cmd.zoomDelta !== 0) {
    const offset = camera.position.clone().sub(controls.target);
    const currentDist = offset.length();
    const nextDist = clamp(
      currentDist * (1 - cmd.zoomDelta * 0.15),
      controls.minDistance,
      controls.maxDistance
    );
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }
}
