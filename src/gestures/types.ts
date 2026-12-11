export type ControlMode = 'mouse' | 'gesture' | 'hybrid';

export type GestureType =
  | 'none'
  | 'open_palm_pause'
  | 'one_hand_rotate'
  | 'pinch_select'
  | 'pinch_zoom'
  | 'spread_zoom_out'
  | 'grab_move'
  | 'two_hand_expand'
  | 'two_hand_compress'
  | 'two_hand_rotate'
  | 'reset_hold';

export type HandTrackingStatus =
  | 'idle'
  | 'requesting_camera'
  | 'loading_model'
  | 'active'
  | 'paused'
  | 'tracking_lost'
  | 'permission_denied'
  | 'device_error';

export interface NormalizedLandmark2D {
  x: number;
  y: number;
  z?: number;
}

export interface ProcessedHand {
  palmCenter: { x: number; y: number };
  wrist: { x: number; y: number };
  thumbTip: { x: number; y: number };
  indexTip: { x: number; y: number };
  handScale: number;
  pinchRatio: number;
  extendedCount: number;
  isOpenPalm: boolean;
  isFist: boolean;
  isPinch: boolean;
  landmarks: NormalizedLandmark2D[];
}

export interface GestureCalibrationData {
  neutralAnchor: { x: number; y: number } | null;
  pinchThreshold: number;
  rotationSensitivity: number;
  zoomSensitivity: number;
  moveSensitivity: number;
  deadZone: number;
}

export interface GestureCommand {
  gesture: GestureType;
  rotateYaw: number;
  rotatePitch: number;
  translateX: number;
  translateY: number;
  zoomDelta: number;
  explodeDelta: number;
  aimCursor: { x: number; y: number } | null;
  triggerSelect: boolean;
  paused: boolean;
  resetProgress: number;
  triggerReset: boolean;
}

export interface GestureTelemetry {
  status: HandTrackingStatus;
  errorMessage: string | null;
  handsDetected: number;
  activeGesture: GestureType;
  paused: boolean;
  resetProgress: number;
  pinchRatio: number | null;
  fps: number;
  latencyMs: number;
  cameraActive: boolean;
}
