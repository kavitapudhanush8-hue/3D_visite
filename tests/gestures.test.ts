import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CALIBRATION } from '../src/gestures/GestureCalibration';
import { GestureRecognizer } from '../src/gestures/GestureRecognizer';
import { processHandLandmarks } from '../src/gestures/HandLandmarkProcessor';
import { NormalizedLandmark2D } from '../src/gestures/types';
import { applyGestureCommandToScene } from '../src/gestures/VehicleGestureController';

function makeHandLandmarks(
  pose: 'open' | 'fist' | 'pinch',
  offsetX = 0.5,
  offsetY = 0.5,
  pinchSpread = 0.03
): NormalizedLandmark2D[] {
  const pts: NormalizedLandmark2D[] = Array.from({ length: 21 }, () => ({
    x: offsetX,
    y: offsetY,
    z: 0,
  }));

  pts[0] = { x: offsetX, y: offsetY + 0.2 };
  pts[2] = { x: offsetX - 0.06, y: offsetY + 0.12 };
  pts[5] = { x: offsetX - 0.07, y: offsetY };
  pts[9] = { x: offsetX, y: offsetY };
  pts[13] = { x: offsetX + 0.06, y: offsetY + 0.01 };
  pts[17] = { x: offsetX + 0.12, y: offsetY + 0.03 };

  if (pose === 'open') {
    pts[4] = { x: offsetX - 0.2, y: offsetY + 0.05 };
    pts[6] = { x: offsetX - 0.07, y: offsetY - 0.09 };
    pts[8] = { x: offsetX - 0.07, y: offsetY - 0.2 };
    pts[10] = { x: offsetX, y: offsetY - 0.1 };
    pts[12] = { x: offsetX, y: offsetY - 0.22 };
    pts[14] = { x: offsetX + 0.06, y: offsetY - 0.09 };
    pts[16] = { x: offsetX + 0.06, y: offsetY - 0.2 };
    pts[18] = { x: offsetX + 0.12, y: offsetY - 0.07 };
    pts[20] = { x: offsetX + 0.12, y: offsetY - 0.16 };
  } else if (pose === 'fist') {
    pts[4] = { x: offsetX - 0.03, y: offsetY + 0.06 };
    pts[6] = { x: offsetX - 0.07, y: offsetY - 0.05 };
    pts[8] = { x: offsetX - 0.05, y: offsetY + 0.08 };
    pts[10] = { x: offsetX, y: offsetY - 0.06 };
    pts[12] = { x: offsetX, y: offsetY + 0.08 };
    pts[14] = { x: offsetX + 0.06, y: offsetY - 0.05 };
    pts[16] = { x: offsetX + 0.05, y: offsetY + 0.08 };
    pts[18] = { x: offsetX + 0.12, y: offsetY - 0.04 };
    pts[20] = { x: offsetX + 0.1, y: offsetY + 0.08 };
  } else {
    pts[4] = { x: offsetX - 0.08, y: offsetY - 0.08 };
    pts[6] = { x: offsetX - 0.07, y: offsetY - 0.09 };
    pts[8] = { x: offsetX - 0.08 + pinchSpread, y: offsetY - 0.08 };
    pts[10] = { x: offsetX, y: offsetY - 0.1 };
    pts[12] = { x: offsetX, y: offsetY - 0.22 };
    pts[14] = { x: offsetX + 0.06, y: offsetY - 0.09 };
    pts[16] = { x: offsetX + 0.06, y: offsetY - 0.2 };
    pts[18] = { x: offsetX + 0.12, y: offsetY - 0.07 };
    pts[20] = { x: offsetX + 0.12, y: offsetY - 0.16 };
  }

  return pts;
}

describe('HandLandmarkProcessor', () => {
  it('classifies open palm, fist, and pinch poses accurately', () => {
    const open = processHandLandmarks(makeHandLandmarks('open'));
    expect(open?.isOpenPalm).toBe(true);
    expect(open?.isFist).toBe(false);

    const fist = processHandLandmarks(makeHandLandmarks('fist'));
    expect(fist?.isFist).toBe(true);
    expect(fist?.isOpenPalm).toBe(false);

    const pinch = processHandLandmarks(makeHandLandmarks('pinch', 0.5, 0.5, 0.02));
    expect(pinch?.isPinch).toBe(true);
    expect(pinch?.isFist).toBe(false);
  });
});

describe('GestureRecognizer (Updated Holographic Mappings)', () => {
  it('1. detects pinch-to-select on pinch onset, pinch closer to zoom in, and spread fingers to zoom out', () => {
    const rec = new GestureRecognizer();
    const relaxed = processHandLandmarks(makeHandLandmarks('open', 0.5, 0.5))!;
    const pinchStart = processHandLandmarks(makeHandLandmarks('pinch', 0.5, 0.5, 0.07))!;
    const pinchCloser = processHandLandmarks(makeHandLandmarks('pinch', 0.5, 0.5, 0.01))!;

    rec.update([relaxed], DEFAULT_CALIBRATION, 100);
    const selectCmd = rec.update([pinchStart], DEFAULT_CALIBRATION, 140);
    expect(selectCmd.gesture).toBe('pinch_select');
    expect(selectCmd.triggerSelect).toBe(true);
    expect(selectCmd.aimCursor).not.toBeNull();

    const zoomInCmd = rec.update([pinchCloser], DEFAULT_CALIBRATION, 180);
    expect(zoomInCmd.gesture).toBe('pinch_zoom');
    expect(zoomInCmd.zoomDelta).toBeGreaterThan(0);

    // After pinch release guard window (500ms+), spreading fingers zooms out
    const semiOpen = processHandLandmarks(makeHandLandmarks('pinch', 0.5, 0.5, 0.1))!;
    rec.update([semiOpen], DEFAULT_CALIBRATION, 720);
    const zoomOutCmd = rec.update([relaxed], DEFAULT_CALIBRATION, 760);
    expect(zoomOutCmd.gesture).toBe('spread_zoom_out');
    expect(zoomOutCmd.zoomDelta).toBeLessThan(0);
  });

  it('2. detects two-hand separation to expand/explode and two-hand compression to collapse', () => {
    const rec = new GestureRecognizer();
    const leftMid = processHandLandmarks(makeHandLandmarks('open', 0.7, 0.5))!;
    const rightMid = processHandLandmarks(makeHandLandmarks('open', 0.3, 0.5))!;
    rec.update([leftMid, rightMid], DEFAULT_CALIBRATION, 100);

    // Move hands apart -> expand / reveal internals
    const leftApart = processHandLandmarks(makeHandLandmarks('open', 0.88, 0.5))!;
    const rightApart = processHandLandmarks(makeHandLandmarks('open', 0.12, 0.5))!;
    const expandCmd = rec.update([leftApart, rightApart], DEFAULT_CALIBRATION, 140);
    expect(expandCmd.gesture).toBe('two_hand_expand');
    expect(expandCmd.explodeDelta).toBeGreaterThan(0);

    // Move hands closer -> compress / collapse object
    const compressCmd = rec.update([leftMid, rightMid], DEFAULT_CALIBRATION, 180);
    expect(compressCmd.gesture).toBe('two_hand_compress');
    expect(compressCmd.explodeDelta).toBeLessThan(0);
  });

  it('3. detects two-hand coordinated rotation without one-hand conflicts', () => {
    const rec = new GestureRecognizer();
    const leftA = processHandLandmarks(makeHandLandmarks('open', 0.75, 0.5))!;
    const rightA = processHandLandmarks(makeHandLandmarks('open', 0.25, 0.5))!;
    rec.update([leftA, rightA], DEFAULT_CALIBRATION, 100);

    const leftShift = processHandLandmarks(makeHandLandmarks('open', 0.65, 0.5))!;
    const rightShift = processHandLandmarks(makeHandLandmarks('open', 0.15, 0.5))!;
    const rotCmd = rec.update([leftShift, rightShift], DEFAULT_CALIBRATION, 140);
    expect(rotCmd.gesture).toBe('two_hand_rotate');
    expect(rotCmd.rotateYaw).not.toBe(0);
  });

  it('4. detects one-hand rotation when moving an open hand past deadZone', () => {
    const rec = new GestureRecognizer();
    const h1 = processHandLandmarks(makeHandLandmarks('open', 0.5, 0.5))!;
    const h2 = processHandLandmarks(makeHandLandmarks('open', 0.4, 0.5))!;

    rec.update([h1], DEFAULT_CALIBRATION, 100);
    const cmd = rec.update([h2], DEFAULT_CALIBRATION, 140);
    expect(cmd.gesture).toBe('one_hand_rotate');
    expect(cmd.rotateYaw).toBeGreaterThan(0);
  });

  it('5. detects grab-and-move on moving fist and avoids drift when resting still', () => {
    const rec = new GestureRecognizer();
    const fist1 = processHandLandmarks(makeHandLandmarks('fist', 0.5, 0.5))!;
    const fistStill = processHandLandmarks(makeHandLandmarks('fist', 0.501, 0.5))!;
    const fistMoved = processHandLandmarks(makeHandLandmarks('fist', 0.38, 0.42))!;

    rec.update([fist1], DEFAULT_CALIBRATION, 100);
    const restCmd = rec.update([fistStill], DEFAULT_CALIBRATION, 140);
    expect(restCmd.translateX).toBe(0);
    expect(restCmd.translateY).toBe(0);

    const moveCmd = rec.update([fistMoved], DEFAULT_CALIBRATION, 180);
    expect(moveCmd.gesture).toBe('grab_move');
    expect(moveCmd.translateX).toBeGreaterThan(0);
    expect(moveCmd.translateY).toBeGreaterThan(0);
  });

  it('6. pauses on sustained steady open palm', () => {
    const rec = new GestureRecognizer();
    const open = processHandLandmarks(makeHandLandmarks('open', 0.5, 0.5))!;

    rec.update([open], DEFAULT_CALIBRATION, 100);
    const pauseCmd = rec.update([open], DEFAULT_CALIBRATION, 1500);
    expect(pauseCmd.paused).toBe(true);
    expect(pauseCmd.rotateYaw).toBe(0);
  });

  it('7. triggers reset on sustained open palm followed by confirmed fist hold', () => {
    const rec = new GestureRecognizer();
    const open = processHandLandmarks(makeHandLandmarks('open', 0.5, 0.5))!;
    const fist = processHandLandmarks(makeHandLandmarks('fist', 0.5, 0.5))!;

    rec.update([open], DEFAULT_CALIBRATION, 100);
    rec.update([open], DEFAULT_CALIBRATION, 560);

    rec.update([fist], DEFAULT_CALIBRATION, 600);
    const midCmd = rec.update([fist], DEFAULT_CALIBRATION, 1000);
    expect(midCmd.gesture).toBe('reset_hold');
    expect(midCmd.resetProgress).toBeGreaterThan(0.4);
    expect(midCmd.triggerReset).toBe(false);

    const resetCmd = rec.update([fist], DEFAULT_CALIBRATION, 1450);
    expect(resetCmd.triggerReset).toBe(true);
  });
});

describe('VehicleGestureController', () => {
  it('forwards pinch-select, two-hand explode adjustments, transforms, and reset to scene hooks', () => {
    const root = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 6);
    const controls = {
      target: new THREE.Vector3(0, 0, 0),
      minDistance: 2.6,
      maxDistance: 16,
      update: vi.fn(),
    } as unknown as OrbitControls;

    const onResetAll = vi.fn();
    const onSelectAtScreenPoint = vi.fn();
    const onAdjustExplode = vi.fn();

    applyGestureCommandToScene(
      root,
      camera,
      controls,
      {
        gesture: 'pinch_select',
        rotateYaw: 0.2,
        rotatePitch: 0.1,
        translateX: 0.4,
        translateY: 0.2,
        zoomDelta: 0.5,
        explodeDelta: 0.3,
        aimCursor: { x: 0.52, y: 0.48 },
        triggerSelect: true,
        paused: false,
        resetProgress: 0,
        triggerReset: false,
      },
      { onResetAll, onSelectAtScreenPoint, onAdjustExplode }
    );

    expect(onSelectAtScreenPoint).toHaveBeenCalledWith(0.52, 0.48);
    expect(onAdjustExplode).toHaveBeenCalledWith(0.3);
    expect(root.rotation.y).toBeCloseTo(0.2);
    expect(root.position.x).toBeCloseTo(0.4);
    expect(camera.position.z).toBeLessThan(6);

    applyGestureCommandToScene(
      root,
      camera,
      controls,
      {
        gesture: 'reset_hold',
        rotateYaw: 0,
        rotatePitch: 0,
        translateX: 0,
        translateY: 0,
        zoomDelta: 0,
        explodeDelta: 0,
        aimCursor: null,
        triggerSelect: false,
        paused: false,
        resetProgress: 1,
        triggerReset: true,
      },
      { onResetAll }
    );

    expect(root.rotation.y).toBe(0);
    expect(root.position.x).toBe(0);
    expect(onResetAll).toHaveBeenCalledTimes(1);
  });
});
