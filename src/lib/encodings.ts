/**
 * Visual encodings. All tuning numbers live in `ENCODING`, so the look can be
 * adjusted in one place without touching components.
 *
 *   yarn band width   = traffic   (linear, so stacked bands add up)
 *   kitten size       = traffic   (square-root scale)
 *   kitten speed      = latency   (lower latency = faster kitten)
 *   signal bars       = latency   (3 / 2 / 1 bars)
 *   place in basket   = latency   (log scale, left = faster)
 *   colour            = which cat (identity colour of the coat, see COAT_COLORS)
 */

export const ENCODING = {
  latency: { fastBelowMs: 80, okUpToMs: 150, scaleMinMs: 10, scaleMaxMs: 250 },
  /** Linear: a cat's band is exactly as wide as the bands of its websites together. */
  band: { pxPerKBps: 36 / 8000, minPx: 2 },
  /** Live ranks the visible destinations; limit their combined width to fit the map. */
  rankedBand: { minPx: 4, maxPx: 14, totalPx: 48 },
  kitten: { minPx: 16, scalePx: 22, maxPx: 40, referenceKBps: 2800 },
  speed: { basePxPerSec: 520, halfSpeedLatencyMs: 60 },
  /**
   * Calm motion: a kitten travels during `travelShare` of its cycle and rests for
   * the rest. Keep in sync with the `mc-trip` and `mc-arrive` keyframes (45 %).
   */
  trip: { travelShare: 0.45, phaseStepSec: 1.3 },
  live: { tickMs: 2400, swing: 0.2 },
} as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Signal-strength bars for a latency: 3 = fast (< 80 ms), 2 = ok (≤ 150 ms), 1 = slow. */
export function signalBars(ms: number): 1 | 2 | 3 {
  if (ms < ENCODING.latency.fastBelowMs) return 3;
  if (ms <= ENCODING.latency.okUpToMs) return 2;
  return 1;
}

/** Stroke width (px) of a yarn band carrying `kbps`. Rounded to 0.5 px. Zero traffic draws nothing. */
export function bandWidth(kbps: number): number {
  if (kbps <= 0) return 0;
  const { pxPerKBps, minPx } = ENCODING.band;
  return Math.max(minPx, Math.round(kbps * pxPerKBps * 2) / 2);
}

/** One width per visible destination in the caller's original order. */
export function rankedBandWidths(rates: number[]): number[] {
  const levels = [...new Set(rates.filter(rate => rate > 0))].sort((a, b) => a - b);
  const { minPx, maxPx, totalPx } = ENCODING.rankedBand;
  const widthByRate = new Map(levels.map((rate, rank) => {
    const position = levels.length === 1 ? 1 : rank / (levels.length - 1);
    return [rate, minPx + position * (maxPx - minPx)];
  }));
  const widths = rates.map(rate => widthByRate.get(rate) ?? 0);
  const sum = widths.reduce((a, b) => a + b, 0);
  const scale = sum > totalPx ? totalPx / sum : 1;
  return widths.map(width => width * scale);
}

/** Size (px) of a courier kitten carrying `kbps`. */
export function kittenSize(kbps: number): number {
  const { minPx, scalePx, maxPx, referenceKBps } = ENCODING.kitten;
  return Math.round(clamp(minPx + scalePx * Math.sqrt(Math.max(0, kbps) / referenceKBps), minPx, maxPx));
}

/** Kitten speed in px per second. Halves when latency reaches `halfSpeedLatencyMs`. */
export function kittenSpeed(latencyMs: number): number {
  const { basePxPerSec, halfSpeedLatencyMs } = ENCODING.speed;
  return basePxPerSec / (1 + Math.max(0, latencyMs) / halfSpeedLatencyMs);
}

/**
 * Full courier cycle in seconds for a path of `lengthPx`: travel time at
 * `kittenSpeed(latencyMs)`, stretched so travel takes `travelShare` of the cycle.
 */
export function courierCycle(lengthPx: number, latencyMs: number): number {
  return lengthPx / kittenSpeed(latencyMs) / ENCODING.trip.travelShare;
}

/** Position of a latency on the basket track: 0 = left (fast) … 1 = right (slow), log scale. */
export function latencyPosition(ms: number): number {
  const { scaleMinMs, scaleMaxMs } = ENCODING.latency;
  const t = (Math.log(Math.max(ms, scaleMinMs)) - Math.log(scaleMinMs)) / (Math.log(scaleMaxMs) - Math.log(scaleMinMs));
  return clamp(t, 0, 1);
}

/** "86 KB/s" or "2.3 MB/s". */
export function formatRate(kbps: number): string {
  if (kbps > 0 && kbps < 1) return `${Math.max(1, Math.round(kbps * 1024))} B/s`;
  return kbps >= 1000 ? `${(kbps / 1024).toFixed(1)} MB/s` : `${Math.round(kbps)} KB/s`;
}

/**
 * Demo traffic simulator: a smooth wobble of ±10 % around `baseKBps`.
 * `index` de-phases sites from each other; `tick` advances every few seconds.
 */
export function simulateTraffic(baseKBps: number, index: number, tick: number): number {
  const wave = 0.5 + 0.5 * Math.sin(tick * 0.9 + index * 1.7);
  return baseKBps * (1 - ENCODING.live.swing / 2 + ENCODING.live.swing * wave);
}
