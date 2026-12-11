import { GestureCalibrationData } from './types';

const SESSION_KEY = 'vehicle_xray_gesture_calibration_v1';

export const DEFAULT_CALIBRATION: GestureCalibrationData = {
  neutralAnchor: null,
  pinchThreshold: 0.42,
  rotationSensitivity: 1.0,
  zoomSensitivity: 1.0,
  moveSensitivity: 1.0,
  deadZone: 0.008,
};

export function loadSessionCalibration(): GestureCalibrationData {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw) as Partial<GestureCalibrationData>;
    return {
      ...DEFAULT_CALIBRATION,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveSessionCalibration(data: GestureCalibrationData): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSessionCalibration(): GestureCalibrationData {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_CALIBRATION };
}
