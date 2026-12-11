import {
  applyDeadZone,
  clamp,
  ExponentialSmoother,
} from './GestureSmoothing';
import {
  GestureCalibrationData,
  GestureCommand,
  GestureType,
  ProcessedHand,
} from './types';

const OPEN_PALM_PAUSE_HOLD_MS = 1300;
const RESET_ARM_HOLD_MS = 400;
const RESET_ARM_WINDOW_MS = 2500;
const RESET_FIST_HOLD_MS = 750;
const PAUSE_COOLDOWN_MS = 1500;
const RESET_COOLDOWN_MS = 2000;
const SELECT_COOLDOWN_MS = 550;
const POST_SELECT_SPREAD_GUARD_MS = 500;

export class GestureRecognizer {
  private paused = false;
  private wasPinching = false;
  private lastOneHandPos: { x: number; y: number } | null = null;
  private lastPinchRatio: number | null = null;
  private lastTwoHandDist: number | null = null;
  private lastTwoHandCenter: { x: number; y: number } | null = null;

  private openPalmStartMs: number | null = null;
  private resetArmedUntilMs = 0;
  private resetFistStartMs: number | null = null;
  private pauseCooldownUntilMs = 0;
  private resetCooldownUntilMs = 0;
  private selectCooldownUntilMs = 0;
  private lastSelectTriggeredMs = -10000;

  private palmXSmoother = new ExponentialSmoother(0.45);
  private palmYSmoother = new ExponentialSmoother(0.45);
  private yawSmoother = new ExponentialSmoother(0.42);
  private pitchSmoother = new ExponentialSmoother(0.42);
  private txSmoother = new ExponentialSmoother(0.42);
  private tySmoother = new ExponentialSmoother(0.42);
  private zoomSmoother = new ExponentialSmoother(0.42);
  private explodeSmoother = new ExponentialSmoother(0.42);

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(value: boolean, nowMs = performance.now()): void {
    this.paused = value;
    this.openPalmStartMs = null;
    this.pauseCooldownUntilMs = nowMs + PAUSE_COOLDOWN_MS;
    this.resetMotionBuffers();
  }

  public resetTrackingState(): void {
    this.wasPinching = false;
    this.lastOneHandPos = null;
    this.lastPinchRatio = null;
    this.lastTwoHandDist = null;
    this.lastTwoHandCenter = null;
    this.openPalmStartMs = null;
    this.resetFistStartMs = null;
    this.resetMotionBuffers();
  }

  private resetMotionBuffers(): void {
    this.palmXSmoother.reset();
    this.palmYSmoother.reset();
    this.yawSmoother.reset();
    this.pitchSmoother.reset();
    this.txSmoother.reset();
    this.tySmoother.reset();
    this.zoomSmoother.reset();
    this.explodeSmoother.reset();
  }

  public update(
    hands: ProcessedHand[],
    calibration: GestureCalibrationData,
    nowMs: number
  ): GestureCommand {
    if (hands.length === 0) {
      this.resetTrackingState();
      return {
        gesture: 'none',
        rotateYaw: 0,
        rotatePitch: 0,
        translateX: 0,
        translateY: 0,
        zoomDelta: 0,
        explodeDelta: 0,
        aimCursor: null,
        triggerSelect: false,
        paused: this.paused,
        resetProgress: 0,
        triggerReset: false,
      };
    }

    // Two-hand mode: Expand / Compress exploded view + Two-hand coordinated rotation
    if (hands.length >= 2) {
      this.wasPinching = false;
      this.lastOneHandPos = null;
      this.lastPinchRatio = null;
      this.openPalmStartMs = null;
      this.resetFistStartMs = null;

      if (this.paused) {
        return {
          gesture: 'open_palm_pause',
          rotateYaw: 0,
          rotatePitch: 0,
          translateX: 0,
          translateY: 0,
          zoomDelta: 0,
          explodeDelta: 0,
          aimCursor: null,
          triggerSelect: false,
          paused: true,
          resetProgress: 0,
          triggerReset: false,
        };
      }

      const [h1, h2] = hands;
      const dist = Math.hypot(
        h1.palmCenter.x - h2.palmCenter.x,
        h1.palmCenter.y - h2.palmCenter.y
      );
      const center = {
        x: (h1.palmCenter.x + h2.palmCenter.x) * 0.5,
        y: (h1.palmCenter.y + h2.palmCenter.y) * 0.5,
      };

      let explodeDelta = 0;
      let rotateYaw = 0;
      let rotatePitch = 0;
      let gesture: GestureType = 'none';

      if (this.lastTwoHandDist !== null && this.lastTwoHandCenter !== null) {
        const dDist = applyDeadZone(
          dist - this.lastTwoHandDist,
          calibration.deadZone * 1.1
        );
        const dx = applyDeadZone(
          center.x - this.lastTwoHandCenter.x,
          calibration.deadZone
        );
        const dy = applyDeadZone(
          center.y - this.lastTwoHandCenter.y,
          calibration.deadZone
        );

        if (Math.abs(dDist) > Math.abs(dx) * 0.85 && Math.abs(dDist) > 0) {
          gesture = dDist > 0 ? 'two_hand_expand' : 'two_hand_compress';
          explodeDelta = this.explodeSmoother.next(
            clamp(dDist * 3.8 * calibration.zoomSensitivity, -0.25, 0.25)
          );
        } else if (dx !== 0 || dy !== 0) {
          gesture = 'two_hand_rotate';
          rotateYaw = this.yawSmoother.next(
            clamp(dx * 3.8 * calibration.rotationSensitivity, -0.25, 0.25)
          );
          rotatePitch = this.pitchSmoother.next(
            clamp(dy * 2.8 * calibration.rotationSensitivity, -0.2, 0.2)
          );
        }
      }

      this.lastTwoHandDist = dist;
      this.lastTwoHandCenter = center;

      return {
        gesture,
        rotateYaw,
        rotatePitch,
        translateX: 0,
        translateY: 0,
        zoomDelta: 0,
        explodeDelta,
        aimCursor: null,
        triggerSelect: false,
        paused: false,
        resetProgress: 0,
        triggerReset: false,
      };
    }

    // Single-hand mode
    this.lastTwoHandDist = null;
    this.lastTwoHandCenter = null;

    const hand = hands[0];
    const smoothPos = {
      x: this.palmXSmoother.next(hand.palmCenter.x),
      y: this.palmYSmoother.next(hand.palmCenter.y),
    };
    const aimCursor = {
      x: (hand.thumbTip.x + hand.indexTip.x) * 0.5,
      y: (hand.thumbTip.y + hand.indexTip.y) * 0.5,
    };

    const prevPos = this.lastOneHandPos;
    const stepMove = prevPos
      ? Math.hypot(smoothPos.x - prevPos.x, smoothPos.y - prevPos.y)
      : 0;

    // 1. Steady Open Palm -> arms Reset and/or toggles Pause (requires 1.3s stillness)
    if (hand.isOpenPalm && stepMove < calibration.deadZone * 1.4) {
      if (this.openPalmStartMs === null) {
        this.openPalmStartMs = nowMs;
      }
      const heldMs = nowMs - this.openPalmStartMs;
      if (heldMs >= RESET_ARM_HOLD_MS) {
        this.resetArmedUntilMs = nowMs + RESET_ARM_WINDOW_MS;
      }
      if (
        heldMs >= OPEN_PALM_PAUSE_HOLD_MS &&
        nowMs >= this.pauseCooldownUntilMs
      ) {
        this.paused = !this.paused;
        this.pauseCooldownUntilMs = nowMs + PAUSE_COOLDOWN_MS;
        this.openPalmStartMs = null;
        this.resetMotionBuffers();
      }
    } else if (!hand.isOpenPalm || stepMove >= calibration.deadZone * 1.4) {
      this.openPalmStartMs = null;
    }

    // 2. Deliberate Reset gesture: Open Palm -> steady Fist hold
    let resetProgress = 0;
    let triggerReset = false;
    if (
      hand.isFist &&
      nowMs <= this.resetArmedUntilMs &&
      nowMs >= this.resetCooldownUntilMs &&
      stepMove < calibration.deadZone * 2.5
    ) {
      if (this.resetFistStartMs === null) {
        this.resetFistStartMs = nowMs;
      }
      const fistHeldMs = nowMs - this.resetFistStartMs;
      resetProgress = clamp(fistHeldMs / RESET_FIST_HOLD_MS, 0, 1);
      if (fistHeldMs >= RESET_FIST_HOLD_MS) {
        triggerReset = true;
        this.paused = false;
        this.resetArmedUntilMs = 0;
        this.resetFistStartMs = null;
        this.resetCooldownUntilMs = nowMs + RESET_COOLDOWN_MS;
        this.resetMotionBuffers();
      }

      this.wasPinching = false;
      this.lastOneHandPos = smoothPos;
      this.lastPinchRatio = hand.pinchRatio;
      return {
        gesture: 'reset_hold',
        rotateYaw: 0,
        rotatePitch: 0,
        translateX: 0,
        translateY: 0,
        zoomDelta: 0,
        explodeDelta: 0,
        aimCursor,
        triggerSelect: false,
        paused: this.paused,
        resetProgress,
        triggerReset,
      };
    } else {
      this.resetFistStartMs = null;
    }

    if (this.paused) {
      this.wasPinching = hand.isPinch;
      this.lastOneHandPos = smoothPos;
      this.lastPinchRatio = hand.pinchRatio;
      return {
        gesture: 'open_palm_pause',
        rotateYaw: 0,
        rotatePitch: 0,
        translateX: 0,
        translateY: 0,
        zoomDelta: 0,
        explodeDelta: 0,
        aimCursor,
        triggerSelect: false,
        paused: true,
        resetProgress: 0,
        triggerReset: false,
      };
    }

    let rotateYaw = 0;
    let rotatePitch = 0;
    let translateX = 0;
    let translateY = 0;
    let zoomDelta = 0;
    let triggerSelect = false;
    let gesture: GestureType = 'none';

    // 3. Pinch edge -> Select component; continued Pinch closer -> Zoom In
    if (hand.isPinch) {
      if (!this.wasPinching && nowMs >= this.selectCooldownUntilMs) {
        triggerSelect = true;
        this.lastSelectTriggeredMs = nowMs;
        this.selectCooldownUntilMs = nowMs + SELECT_COOLDOWN_MS;
        gesture = 'pinch_select';
      } else {
        gesture = 'pinch_zoom';
        if (this.lastPinchRatio !== null) {
          const dPinch = applyDeadZone(
            this.lastPinchRatio - hand.pinchRatio,
            calibration.deadZone * 1.4
          );
          if (dPinch > 0) {
            zoomDelta = this.zoomSmoother.next(
              clamp(dPinch * 6.0 * calibration.zoomSensitivity, 0, 0.7)
            );
          }
        }
      }
      this.wasPinching = true;
      this.lastPinchRatio = hand.pinchRatio;
    } else {
      const justReleasedPinch =
        this.wasPinching ||
        nowMs - this.lastSelectTriggeredMs < POST_SELECT_SPREAD_GUARD_MS;
      this.wasPinching = false;

      // 4. Spread fingers outward while open/relaxed (guard against pinch-select release)
      if (
        !hand.isFist &&
        !justReleasedPinch &&
        this.lastPinchRatio !== null &&
        hand.pinchRatio - this.lastPinchRatio > calibration.deadZone * 2.5
      ) {
        const dSpread = hand.pinchRatio - this.lastPinchRatio;
        zoomDelta = this.zoomSmoother.next(
          clamp(-dSpread * 4.8 * calibration.zoomSensitivity, -0.7, 0)
        );
        gesture = 'spread_zoom_out';
      } else if (prevPos) {
        const dx = applyDeadZone(
          smoothPos.x - prevPos.x,
          calibration.deadZone * 0.85
        );
        const dy = applyDeadZone(
          smoothPos.y - prevPos.y,
          calibration.deadZone * 0.85
        );

        if (hand.isFist) {
          if (dx !== 0 || dy !== 0) {
            this.resetArmedUntilMs = 0;
            gesture = 'grab_move';
            translateX = this.txSmoother.next(
              clamp(dx * 4.2 * calibration.moveSensitivity, -0.28, 0.28)
            );
            translateY = this.tySmoother.next(
              clamp(-dy * 3.8 * calibration.moveSensitivity, -0.28, 0.28)
            );
          }
        } else if (dx !== 0 || dy !== 0) {
          gesture = 'one_hand_rotate';
          rotateYaw = this.yawSmoother.next(
            clamp(dx * 4.0 * calibration.rotationSensitivity, -0.26, 0.26)
          );
          rotatePitch = this.pitchSmoother.next(
            clamp(dy * 3.0 * calibration.rotationSensitivity, -0.2, 0.2)
          );
        }
      }

      this.lastPinchRatio = !hand.isFist ? hand.pinchRatio : null;
    }

    this.lastOneHandPos = smoothPos;

    return {
      gesture,
      rotateYaw,
      rotatePitch,
      translateX,
      translateY,
      zoomDelta,
      explodeDelta: 0,
      aimCursor,
      triggerSelect,
      paused: false,
      resetProgress: 0,
      triggerReset: false,
    };
  }
}
