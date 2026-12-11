export function applyDeadZone(value: number, threshold: number): number {
  if (Math.abs(value) <= threshold) {
    return 0;
  }
  return value > 0 ? value - threshold : value + threshold;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export class ExponentialSmoother {
  private alpha: number;
  private value: number | null = null;

  constructor(alpha = 0.35) {
    this.alpha = clamp(alpha, 0.05, 1);
  }

  public next(sample: number): number {
    if (this.value === null) {
      this.value = sample;
      return sample;
    }
    if (sample !== 0 && this.value * sample < 0) {
      this.value = 0;
    }
    this.value = this.alpha * sample + (1 - this.alpha) * this.value;
    return this.value;
  }

  public reset(): void {
    this.value = null;
  }
}
