import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Hand,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import {
  clearGestureCursor,
  dispatchGestureCommand,
} from '../../gestures/gestureSceneBridge';
import { GestureRecognizer } from '../../gestures/GestureRecognizer';
import {
  CameraDeviceInfo,
  HandTrackingService,
  listVideoInputDevices,
} from '../../gestures/HandTrackingService';
import {
  ControlMode,
  GestureTelemetry,
  HandTrackingStatus,
  ProcessedHand,
} from '../../gestures/types';
import { useViewerStore } from '../../store/useViewerStore';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const GESTURE_LABELS: Record<string, string> = {
  none: 'Idle / Neutral',
  one_hand_rotate: '1-Hand Rotate',
  pinch_select: 'Pinch to Select',
  pinch_zoom: 'Pinch Zoom In',
  spread_zoom_out: 'Spread Zoom Out',
  grab_move: 'Grab & Move',
  two_hand_expand: '2-Hand Expand',
  two_hand_compress: '2-Hand Compress',
  two_hand_rotate: '2-Hand Rotate',
  open_palm_pause: 'Open Palm Pause',
  reset_hold: 'Reset View',
};

const GESTURE_GUIDE: Array<{ gesture: string; action: string }> = [
  { gesture: 'Pinch thumb + index', action: 'Select component' },
  { gesture: 'Pinch closer', action: 'Zoom in' },
  { gesture: 'Spread fingers', action: 'Zoom out' },
  { gesture: 'Two hands apart', action: 'Expand / explode internals' },
  { gesture: 'Two hands closer', action: 'Compress / collapse view' },
  { gesture: 'Open hand L/R/U/D', action: 'Rotate object' },
  { gesture: 'Closed fist + move', action: 'Grab and move object' },
  { gesture: 'Hold open palm', action: 'Pause gesture control' },
  { gesture: 'Open palm -> Fist', action: 'Reset camera & model' },
];

const INITIAL_TELEMETRY: GestureTelemetry = {
  status: 'idle',
  errorMessage: null,
  handsDetected: 0,
  activeGesture: 'none',
  paused: false,
  resetProgress: 0,
  pinchRatio: null,
  fps: 0,
  latencyMs: 0,
  cameraActive: false,
};

function drawHandOverlay(
  canvas: HTMLCanvasElement,
  hands: ProcessedHand[]
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  hands.forEach((hand, handIdx) => {
    const strokeColor = handIdx === 0 ? '#45d8ff' : '#69e2b0';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;

    HAND_CONNECTIONS.forEach(([a, b]) => {
      const p1 = hand.landmarks[a];
      const p2 = hand.landmarks[b];
      if (!p1 || !p2) return;
      ctx.beginPath();
      ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
      ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
      ctx.stroke();
    });

    hand.landmarks.forEach((pt, idx) => {
      const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
      ctx.fillStyle = isTip ? '#ffffff' : strokeColor;
      ctx.beginPath();
      ctx.arc(pt.x * canvas.width, pt.y * canvas.height, isTip ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

export const GestureControlPanel: React.FC = () => {
  const gesturePanelOpen = useViewerStore((s) => s.gesturePanelOpen);
  const setGesturePanelOpen = useViewerStore((s) => s.setGesturePanelOpen);
  const controlMode = useViewerStore((s) => s.controlMode);
  const setControlMode = useViewerStore((s) => s.setControlMode);
  const calibration = useViewerStore((s) => s.gestureCalibration);
  const updateCalibration = useViewerStore((s) => s.updateGestureCalibration);
  const resetCalibration = useViewerStore((s) => s.resetGestureCalibration);
  const resetModel = useViewerStore((s) => s.resetModel);
  const resetCamera = useViewerStore((s) => s.resetCamera);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const serviceRef = useRef<HandTrackingService | null>(null);
  const recognizerRef = useRef<GestureRecognizer>(new GestureRecognizer());
  const calibrationRef = useRef(calibration);
  const controlModeRef = useRef<ControlMode>(controlMode);
  const showSkeletonRef = useRef(true);
  const latestHandRef = useRef<ProcessedHand | null>(null);
  const lastUiSyncRef = useRef(0);
  const lastHandSeenMsRef = useRef(0);

  const [telemetry, setTelemetry] = useState<GestureTelemetry>(INITIAL_TELEMETRY);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showCalibration, setShowCalibration] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [cameras, setCameras] = useState<CameraDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isBlackFeed, setIsBlackFeed] = useState(false);

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  useEffect(() => {
    controlModeRef.current = controlMode;
  }, [controlMode]);

  useEffect(() => {
    showSkeletonRef.current = showSkeleton;
    if (!showSkeleton && overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      ctx?.clearRect(
        0,
        0,
        overlayCanvasRef.current.width,
        overlayCanvasRef.current.height
      );
    }
  }, [showSkeleton]);

  useEffect(() => {
    const service = new HandTrackingService();
    serviceRef.current = service;
    listVideoInputDevices().then(setCameras).catch(() => {});
    return () => {
      service.dispose();
      serviceRef.current = null;
    };
  }, []);

  const handleDisableCamera = () => {
    serviceRef.current?.stop();
    recognizerRef.current.resetTrackingState();
    clearGestureCursor();
    latestHandRef.current = null;
    setIsBlackFeed(false);
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      ctx?.clearRect(
        0,
        0,
        overlayCanvasRef.current.width,
        overlayCanvasRef.current.height
      );
    }
    setTelemetry(INITIAL_TELEMETRY);
  };

  const startWithDevice = async (deviceId?: string) => {
    const videoEl = videoRef.current;
    const service = serviceRef.current;
    if (!videoEl || !service) return;

    recognizerRef.current.setPaused(false);
    lastHandSeenMsRef.current = performance.now();
    setIsBlackFeed(false);

    await service.start(
      videoEl,
      () => calibrationRef.current,
      {
        onDevices: (list) => {
          setCameras(list);
          if (!deviceId && list.length > 0) {
            setSelectedDeviceId(list[0].deviceId);
          }
        },
        onStatus: (status: HandTrackingStatus, error?: string | null) => {
          setTelemetry((prev) => ({
            ...prev,
            status,
            errorMessage: error ?? null,
            cameraActive:
              status === 'active' ||
              status === 'paused' ||
              status === 'tracking_lost' ||
              status === 'loading_model',
          }));
        },
        onHands: ({ hands, timestampMs, latencyMs, isBlackFrame }) => {
          latestHandRef.current = hands[0] ?? null;
          if (hands.length > 0) {
            lastHandSeenMsRef.current = timestampMs;
          }

          if (overlayCanvasRef.current && showSkeletonRef.current) {
            drawHandOverlay(overlayCanvasRef.current, hands);
          }

          const cmd = recognizerRef.current.update(
            hands,
            calibrationRef.current,
            timestampMs
          );

          if (controlModeRef.current !== 'mouse') {
            dispatchGestureCommand(cmd);
          }

          if (timestampMs - lastUiSyncRef.current >= 95) {
            lastUiSyncRef.current = timestampMs;
            setIsBlackFeed(isBlackFrame);
            const trackingLost =
              hands.length === 0 &&
              timestampMs - lastHandSeenMsRef.current > 1500;
            const nextStatus: HandTrackingStatus = cmd.paused
              ? 'paused'
              : trackingLost
                ? 'tracking_lost'
                : 'active';

            setTelemetry({
              status: nextStatus,
              errorMessage: null,
              handsDetected: hands.length,
              activeGesture: cmd.gesture,
              paused: cmd.paused,
              resetProgress: cmd.resetProgress,
              pinchRatio: hands[0]?.pinchRatio ?? null,
              fps:
                latencyMs > 0
                  ? Math.min(30, Math.round(1000 / Math.max(latencyMs, 33)))
                  : 30,
              latencyMs: Math.round(latencyMs),
              cameraActive: true,
            });
          }
        },
      },
      deviceId || undefined
    );
  };

  const handleEnableCamera = () => {
    void startWithDevice(selectedDeviceId || undefined);
  };

  const handleCameraChange = (nextDeviceId: string) => {
    setSelectedDeviceId(nextDeviceId);
    if (telemetry.cameraActive) {
      void startWithDevice(nextDeviceId);
    }
  };

  const handleTogglePause = () => {
    const nextPaused = !recognizerRef.current.isPaused();
    recognizerRef.current.setPaused(nextPaused);
    setTelemetry((prev) => ({
      ...prev,
      paused: nextPaused,
      status: nextPaused ? 'paused' : 'active',
    }));
  };

  const handleCalibrateNeutral = () => {
    const hand = latestHandRef.current;
    if (hand) {
      updateCalibration({ neutralAnchor: { ...hand.palmCenter } });
    }
  };

  const handleResetVehicle = () => {
    resetModel();
    resetCamera();
  };

  if (!gesturePanelOpen) {
    return null;
  }

  return (
    <aside
      className="panel gesture-panel"
      aria-label="Real-time hand gesture control"
    >
      <div className="panel-head">
        <div className="gesture-title">
          <Hand size={16} />
          <div>
            <span className="eyebrow">HAND TRACKING</span>
            <h2>Gesture Control</h2>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close gesture control panel"
          onClick={() => {
            handleDisableCamera();
            setGesturePanelOpen(false);
          }}
        >
          <X size={15} />
        </button>
      </div>

      <div className="gesture-body">
        <div className="gesture-status-row">
          <span
            className={`cam-badge ${telemetry.cameraActive ? 'live' : 'off'}`}
          >
            <i aria-hidden="true" />
            {telemetry.cameraActive ? 'CAMERA ACTIVE' : 'CAMERA OFF'}
          </span>
          <span className="tracking-state">
            {telemetry.status.replace('_', ' ').toUpperCase()} ·{' '}
            {telemetry.handsDetected} HAND
            {telemetry.handsDetected === 1 ? '' : 'S'}
          </span>
        </div>

        {cameras.length > 0 && (
          <select
            className="vehicle-select"
            aria-label="Select webcam device"
            value={selectedDeviceId}
            onChange={(e) => handleCameraChange(e.target.value)}
          >
            {cameras.map((cam) => (
              <option key={cam.deviceId || cam.label} value={cam.deviceId}>
                {cam.label}
              </option>
            ))}
          </select>
        )}

        {telemetry.paused && (
          <div className="gesture-paused-banner" role="status">
            <span>GESTURE CONTROL PAUSED</span>
            <button type="button" onClick={handleTogglePause}>
              <Play size={12} /> Resume
            </button>
          </div>
        )}

        {isBlackFeed && telemetry.cameraActive && (
          <div className="modal-notice" role="status">
            <AlertTriangle size={15} />
            <p>
              Webcam feed appears black. Check your laptop camera privacy
              shutter/key, lighting, or select another camera above.
            </p>
          </div>
        )}

        {telemetry.errorMessage && (
          <div className="assistant-error" role="alert">
            {telemetry.errorMessage}
          </div>
        )}

        <div className="webcam-stage">
          <video
            ref={videoRef}
            className="webcam-video"
            autoPlay
            muted
            playsInline
            aria-label="Live webcam preview for hand gesture detection"
          />
          <canvas
            ref={overlayCanvasRef}
            className="webcam-overlay"
            width={320}
            height={240}
          />
          {!telemetry.cameraActive && (
            <div className="webcam-placeholder">
              <CameraOff size={20} />
              <span>Enable webcam to track hand gestures locally</span>
            </div>
          )}
        </div>

        <div className="gesture-actions">
          {!telemetry.cameraActive ? (
            <button
              type="button"
              className="tool-btn active"
              onClick={handleEnableCamera}
            >
              <Camera size={14} /> Enable Camera
            </button>
          ) : (
            <button
              type="button"
              className="tool-btn danger"
              onClick={handleDisableCamera}
            >
              <CameraOff size={14} /> Disable Camera
            </button>
          )}

          <button
            type="button"
            className="tool-btn"
            disabled={!telemetry.cameraActive}
            onClick={handleTogglePause}
          >
            {telemetry.paused ? <Play size={14} /> : <Pause size={14} />}
            {telemetry.paused ? 'Resume' : 'Pause'}
          </button>

          <button
            type="button"
            className="tool-btn"
            onClick={handleResetVehicle}
            title="Reset vehicle transform and camera"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="gesture-telemetry">
          <div>
            <span>GESTURE</span>
            <b>
              {GESTURE_LABELS[telemetry.activeGesture] ??
                telemetry.activeGesture}
            </b>
          </div>
          <div>
            <span>LATENCY</span>
            <b>{telemetry.cameraActive ? `${telemetry.latencyMs} ms` : '--'}</b>
          </div>
        </div>

        {telemetry.resetProgress > 0 && (
          <div className="assembly-progress" aria-label="Reset hold progress">
            <div
              className="assembly-bar"
              style={{ width: `${Math.round(telemetry.resetProgress * 100)}%` }}
            />
          </div>
        )}

        <div
          className="control-mode-bar"
          role="group"
          aria-label="Interaction mode"
        >
          {(['mouse', 'gesture', 'hybrid'] as ControlMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`tab-pill ${controlMode === m ? 'active' : ''}`}
              aria-pressed={controlMode === m}
              onClick={() => setControlMode(m)}
            >
              {m.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="gesture-toggles">
          <label className="skeleton-toggle">
            <input
              type="checkbox"
              checked={showSkeleton}
              onChange={(e) => setShowSkeleton(e.target.checked)}
            />
            <span>Skeleton</span>
          </label>
          <div className="gesture-subactions">
            <button
              type="button"
              className="parent-link"
              onClick={() => setShowGuide((v) => !v)}
            >
              {showGuide ? 'Hide Guide' : 'Guide'}
            </button>
            <button
              type="button"
              className="parent-link"
              onClick={() => setShowCalibration((v) => !v)}
            >
              <Sliders size={12} />{' '}
              {showCalibration ? 'Hide Calib' : 'Calibrate'}
            </button>
          </div>
        </div>

        {showGuide && (
          <div className="gesture-guide" aria-label="Hand gesture reference guide">
            <span className="detail-label">GESTURE MAPPING</span>
            <ul>
              {GESTURE_GUIDE.map((item) => (
                <li key={item.gesture}>
                  <span>{item.gesture}</span>
                  <b>{item.action}</b>
                </li>
              ))}
            </ul>
            <p className="guide-tips">
              Pro tips: use even lighting, keep hands centered, and adjust
              sensitivity if tracking feels fast.
            </p>
          </div>
        )}

        {showCalibration && (
          <div className="calibration-box">
            <div className="calib-row">
              <span>
                Rotation Sensitivity (
                {calibration.rotationSensitivity.toFixed(1)}x)
              </span>
              <input
                type="range"
                min="0.3"
                max="2.5"
                step="0.1"
                value={calibration.rotationSensitivity}
                onChange={(e) =>
                  updateCalibration({
                    rotationSensitivity: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="calib-row">
              <span>
                Zoom Sensitivity ({calibration.zoomSensitivity.toFixed(1)}x)
              </span>
              <input
                type="range"
                min="0.3"
                max="2.5"
                step="0.1"
                value={calibration.zoomSensitivity}
                onChange={(e) =>
                  updateCalibration({
                    zoomSensitivity: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="calib-row">
              <span>
                Move Sensitivity ({calibration.moveSensitivity.toFixed(1)}x)
              </span>
              <input
                type="range"
                min="0.3"
                max="2.5"
                step="0.1"
                value={calibration.moveSensitivity}
                onChange={(e) =>
                  updateCalibration({
                    moveSensitivity: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="calib-row">
              <span>
                Pinch Threshold ({calibration.pinchThreshold.toFixed(2)}) ·
                Live:{' '}
                {telemetry.pinchRatio !== null
                  ? telemetry.pinchRatio.toFixed(2)
                  : '--'}
              </span>
              <input
                type="range"
                min="0.2"
                max="0.7"
                step="0.02"
                value={calibration.pinchThreshold}
                onChange={(e) =>
                  updateCalibration({
                    pinchThreshold: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="calib-actions">
              <button
                type="button"
                className="tool-btn"
                disabled={!telemetry.cameraActive}
                onClick={handleCalibrateNeutral}
              >
                Set Neutral Pose
              </button>
              <button
                type="button"
                className="tool-btn"
                onClick={resetCalibration}
              >
                Defaults
              </button>
            </div>
          </div>
        )}

        <div className="privacy-note">
          <ShieldCheck size={14} />
          <span>
            100% local browser processing. Webcam frames are never recorded or
            sent to external servers.
          </span>
        </div>
      </div>
    </aside>
  );
};
