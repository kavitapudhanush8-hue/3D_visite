import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { processHandLandmarks } from './HandLandmarkProcessor';
import {
  GestureCalibrationData,
  HandTrackingStatus,
  ProcessedHand,
} from './types';

export interface HandFrameResult {
  hands: ProcessedHand[];
  timestampMs: number;
  latencyMs: number;
  isBlackFrame: boolean;
  videoResolution: string;
}

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

const MIN_DETECTION_INTERVAL_MS = 40; // ~25 Hz leaves ample GPU/CPU headroom for 60fps Three.js

export async function listVideoInputDevices(): Promise<CameraDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === 'videoinput')
    .map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label || `Camera ${idx + 1}`,
    }));
}

export class HandTrackingService {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private probeCanvas: HTMLCanvasElement | null = null;
  private rafId = 0;
  private running = false;
  private lastProcessMs = 0;
  private lastFrameTs = 0;
  private lastBrightnessCheckMs = 0;
  private lastIsBlackFrame = false;

  private checkBlackFrame(video: HTMLVideoElement): boolean {
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      return true;
    }
    if (!this.probeCanvas) {
      this.probeCanvas = document.createElement('canvas');
      this.probeCanvas.width = 12;
      this.probeCanvas.height = 12;
    }
    const ctx = this.probeCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(video, 0, 0, 12, 12);
    const data = ctx.getImageData(0, 0, 12, 12).data;
    let totalLum = 0;
    for (let i = 0; i < data.length; i += 4) {
      totalLum += data[i] + data[i + 1] + data[i + 2];
    }
    const avg = totalLum / ((data.length / 4) * 3);
    return avg < 5;
  }

  private async createLandmarker(delegate: 'GPU' | 'CPU'): Promise<HandLandmarker> {
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    return HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/mediapipe/hand_landmarker.task',
        delegate,
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });
  }

  public async start(
    videoElement: HTMLVideoElement,
    getCalibration: () => GestureCalibrationData,
    callbacks: {
      onStatus: (status: HandTrackingStatus, error?: string | null) => void;
      onHands: (result: HandFrameResult) => void;
      onDevices?: (devices: CameraDeviceInfo[]) => void;
    },
    preferredDeviceId?: string
  ): Promise<void> {
    if (this.running) {
      this.stop();
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      callbacks.onStatus(
        'device_error',
        'Webcam MediaDevices API is unavailable in this browser context.'
      );
      return;
    }

    this.running = true;
    this.videoEl = videoElement;
    this.lastFrameTs = 0;
    this.lastBrightnessCheckMs = 0;
    this.lastIsBlackFrame = false;
    callbacks.onStatus('requesting_camera', null);

    // 320x240 gives 4x faster inference with identical MediaPipe landmark accuracy
    const videoConstraints: MediaTrackConstraints = preferredDeviceId
      ? {
          deviceId: { exact: preferredDeviceId },
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30 },
        }
      : {
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30 },
          facingMode: 'user',
        };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
    } catch (err: unknown) {
      this.running = false;
      const domErr = err as { name?: string; message?: string };
      if (
        domErr?.name === 'NotAllowedError' ||
        domErr?.name === 'PermissionDeniedError'
      ) {
        callbacks.onStatus(
          'permission_denied',
          'Camera permission was denied. Enable webcam access in your browser to use gestures.'
        );
      } else {
        callbacks.onStatus(
          'device_error',
          domErr?.message || 'Unable to access a webcam device.'
        );
      }
      return;
    }

    if (!this.running) {
      this.stopTracks();
      return;
    }

    if (callbacks.onDevices) {
      listVideoInputDevices()
        .then(callbacks.onDevices)
        .catch(() => {});
    }

    videoElement.srcObject = this.stream;
    try {
      await videoElement.play();
    } catch {
      // Metadata event completes playback when ready
    }

    callbacks.onStatus('loading_model', null);
    try {
      if (!this.landmarker) {
        try {
          this.landmarker = await this.createLandmarker('GPU');
        } catch {
          this.landmarker = await this.createLandmarker('CPU');
        }
      }
    } catch (err: unknown) {
      this.stop();
      callbacks.onStatus(
        'device_error',
        err instanceof Error
          ? err.message
          : 'Failed to initialize local MediaPipe Hand Landmarker.'
      );
      return;
    }

    if (!this.running) {
      this.stop();
      return;
    }

    callbacks.onStatus('active', null);

    const loop = () => {
      if (!this.running || !this.videoEl || !this.landmarker) {
        return;
      }
      this.rafId = requestAnimationFrame(loop);

      const now = performance.now();
      if (
        now - this.lastProcessMs < MIN_DETECTION_INTERVAL_MS ||
        this.videoEl.readyState < 2 ||
        this.videoEl.videoWidth === 0
      ) {
        return;
      }
      this.lastProcessMs = now;

      const ts = Math.max(Math.floor(now), this.lastFrameTs + 1);
      this.lastFrameTs = ts;

      // Infrequent luminance sanity check (avoids frequent synchronous readback stalls)
      if (this.lastBrightnessCheckMs === 0 || now - this.lastBrightnessCheckMs > 4000) {
        this.lastBrightnessCheckMs = now;
        this.lastIsBlackFrame = this.checkBlackFrame(this.videoEl);
      }

      const t0 = performance.now();
      const raw = this.landmarker.detectForVideo(this.videoEl, ts);
      const latencyMs = performance.now() - t0;

      const threshold = getCalibration().pinchThreshold;
      const hands: ProcessedHand[] = [];
      for (const lmList of raw.landmarks ?? []) {
        const processed = processHandLandmarks(lmList, threshold);
        if (processed) {
          hands.push(processed);
        }
      }

      callbacks.onHands({
        hands,
        timestampMs: now,
        latencyMs,
        isBlackFrame: this.lastIsBlackFrame,
        videoResolution: `${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`,
      });
    };

    this.rafId = requestAnimationFrame(loop);
  }

  private stopTracks(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
  }

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.stopTracks();
  }

  public dispose(): void {
    this.stop();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.probeCanvas = null;
  }
}
