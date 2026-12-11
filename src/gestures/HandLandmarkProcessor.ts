import { NormalizedLandmark2D, ProcessedHand } from './types';

function dist2D(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function mirrorPoint(pt: NormalizedLandmark2D): NormalizedLandmark2D {
  return {
    x: 1 - pt.x,
    y: pt.y,
    z: pt.z ?? 0,
  };
}

function isFingerExtended(
  wrist: NormalizedLandmark2D,
  pip: NormalizedLandmark2D,
  tip: NormalizedLandmark2D
): boolean {
  return dist2D(wrist, tip) > dist2D(wrist, pip) * 1.06;
}

export function processHandLandmarks(
  rawLandmarks: NormalizedLandmark2D[],
  pinchThreshold = 0.42
): ProcessedHand | null {
  if (!rawLandmarks || rawLandmarks.length < 21) {
    return null;
  }

  const lm = rawLandmarks.map(mirrorPoint);
  const wrist = lm[0];
  const thumbTip = lm[4];
  const indexMcp = lm[5];
  const indexPip = lm[6];
  const indexTip = lm[8];
  const middleMcp = lm[9];
  const middlePip = lm[10];
  const middleTip = lm[12];
  const ringMcp = lm[13];
  const ringPip = lm[14];
  const ringTip = lm[16];
  const pinkyMcp = lm[17];
  const pinkyPip = lm[18];
  const pinkyTip = lm[20];

  const palmPts = [wrist, indexMcp, middleMcp, ringMcp, pinkyMcp];
  const palmCenter = {
    x: palmPts.reduce((acc, p) => acc + p.x, 0) / palmPts.length,
    y: palmPts.reduce((acc, p) => acc + p.y, 0) / palmPts.length,
  };

  const handScale = Math.max(dist2D(wrist, middleMcp), 0.08);
  const pinchRatio = dist2D(thumbTip, indexTip) / handScale;

  const indexExt = isFingerExtended(wrist, indexPip, indexTip);
  const middleExt = isFingerExtended(wrist, middlePip, middleTip);
  const ringExt = isFingerExtended(wrist, ringPip, ringTip);
  const pinkyExt = isFingerExtended(wrist, pinkyPip, pinkyTip);
  const thumbExt = dist2D(pinkyMcp, thumbTip) > dist2D(pinkyMcp, lm[2]) * 1.15;

  const extendedCount = [thumbExt, indexExt, middleExt, ringExt, pinkyExt].filter(
    Boolean
  ).length;

  const isOpenPalm =
    indexExt &&
    middleExt &&
    ringExt &&
    pinkyExt &&
    pinchRatio > pinchThreshold * 1.25;

  const curledCount = [!indexExt, !middleExt, !ringExt, !pinkyExt].filter(
    Boolean
  ).length;
  const isFist = !indexExt && !middleExt && curledCount >= 3;

  // Pinch occurs when thumb and index tips come close while other fingers are not clenched into a fist.
  const isPinch =
    pinchRatio <= pinchThreshold && (middleExt || ringExt || pinkyExt);

  return {
    palmCenter,
    wrist,
    thumbTip,
    indexTip,
    handScale,
    pinchRatio,
    extendedCount,
    isOpenPalm,
    isFist,
    isPinch,
    landmarks: lm,
  };
}
