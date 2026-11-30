/**
 * Visual encodings. All tuning numbers live in `ENCODING`, so the look can be
 * adjusted in one place without touching components.
 *
 *   yarn band width   = traffic   (square-root scale)
 *   kitten size       = traffic   (square-root scale)
 *   kitten speed      = latency   (lower latency = faster kitten)
 *   colour (band, collar, ms label) = latency tone
 */

export const ENCODING = {
  latency: { fastBelowMs: 80, okUpToMs: 150 },
  band: { minPx: 2, scalePx: 28, maxPx: 34, referenceKBps: 6000 },
  kitten: { minPx: 16, scalePx: 22, maxPx: 40, referenceKBps: 2800 },
  speed: { basePxPerSec: 420, halfSpeedLatencyMs: 60 },
  live: { tickMs: 2400, swing: 0.3 },
} as const;

export type LatencyTone = 'fast' | 'ok' | 'slow';

export const TONE_COLORS: Record<LatencyTone, { main: string; soft: string; ink: string }> = {
  fast: { main: '#3FA57F', soft: '#E3F6EE', ink: '#1F6B50' },
  ok: { main: '#F29A4A', soft: '#FFF0E1', ink: '#8A4A10' },
  slow: { main: '#E2607A', soft: '#FFE8ED', ink: '#9A2340' },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function latencyTone(ms: number): LatencyTone {
  if (ms < ENCODING.latency.fastBelowMs) return 'fast';
  if (ms <= ENCODING.latency.okUpToMs) return 'ok';
  return 'slow';
}

/** Stroke width (px) of a yarn band carrying `kbps`. Zero traffic draws nothing. */
export function bandWidth(kbps: number): number {
  if (kbps <= 0) return 0;
  const { minPx, scalePx, maxPx, referenceKBps } = ENCODING.band;
  return Math.min(maxPx, minPx + scalePx * Math.sqrt(kbps / referenceKBps));
}

/** Size (px) of a courier kitten carrying `kbps`. */
export function kittenSize(kbps: number): number {
  const { minPx, scalePx, maxPx, referenceKBps } = ENCODING.kitten;
  return clamp(minPx + scalePx * Math.sqrt(Math.max(0, kbps) / referenceKBps), minPx, maxPx);
}

/** Kitten speed in px per second. Halves when latency reaches `halfSpeedLatencyMs`. */
export function kittenSpeed(latencyMs: number): number {
  const { basePxPerSec, halfSpeedLatencyMs } = ENCODING.speed;
  return basePxPerSec / (1 + Math.max(0, latencyMs) / halfSpeedLatencyMs);
}

/** "86 KB/s" or "2.3 MB/s". */
export function formatRate(kbps: number): string {
  return kbps >= 1000 ? `${(kbps / 1024).toFixed(1)} MB/s` : `${Math.round(kbps)} KB/s`;
}

/**
 * Demo traffic simulator: a smooth wobble of about ±15% around `baseKBps`.
 * `index` de-phases sites from each other; `tick` advances every few seconds.
 */
export function simulateTraffic(baseKBps: number, index: number, tick: number): number {
  const wave = 0.5 + 0.5 * Math.sin(tick * 0.9 + index * 1.7);
  return baseKBps * (1 - ENCODING.live.swing / 2 + ENCODING.live.swing * wave);
}
