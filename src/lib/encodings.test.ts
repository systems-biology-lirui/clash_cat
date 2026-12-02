import { describe, expect, it } from 'vitest';
import {
  bandWidth,
  courierCycle,
  ENCODING,
  formatRate,
  kittenSize,
  kittenSpeed,
  latencyPosition,
  rankedBandWidths,
  signalBars,
  simulateTraffic,
} from './encodings';

describe('encodings', () => {
  it('turns latency into signal bars', () => {
    expect(signalBars(42)).toBe(3);
    expect(signalBars(80)).toBe(2);
    expect(signalBars(150)).toBe(2);
    expect(signalBars(151)).toBe(1);
  });

  it('draws bands linearly, so stacked bands add up', () => {
    expect(bandWidth(0)).toBe(0);
    expect(bandWidth(50)).toBe(ENCODING.band.minPx);
    expect(bandWidth(2000)).toBe(9);
    expect(bandWidth(4000)).toBe(18);
    expect(bandWidth(8000)).toBe(36);
    expect(bandWidth(1234) * 2).toBe(Math.round(bandWidth(1234) * 2)); // half-pixel steps
  });

  it('grows kittens with traffic on a square-root scale, within limits', () => {
    expect(kittenSize(0)).toBe(16);
    expect(kittenSize(700)).toBe(27);
    expect(kittenSize(2800)).toBe(38);
    expect(kittenSize(1e9)).toBe(40);
  });

  it('ranks low rates, gives ties equal widths and ignores the absolute scale', () => {
    const rates = [0.3, 0, 0.1, 0.2, 0.3];
    const widths = rankedBandWidths(rates);
    expect(widths[1]).toBe(0);
    expect(widths[2]).toBeGreaterThan(0);
    expect(widths[3]).toBeGreaterThan(widths[2]);
    expect(widths[0]).toBeGreaterThan(widths[3]);
    expect(widths[0] - widths[3]).toBeGreaterThan(widths[3] - widths[2]);
    expect(widths[4]).toBe(widths[0]);
    expect(rankedBandWidths(rates.map(rate => rate * 10000))).toEqual(widths);
    expect(rankedBandWidths([0, 0])).toEqual([0, 0]);
    expect(rankedBandWidths([0.001])).toEqual([ENCODING.rankedBand.maxPx]);
    const crowded = rankedBandWidths(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(crowded.reduce((sum, width) => sum + width, 0)).toBeCloseTo(ENCODING.rankedBand.totalPx);
  });

  it('makes kittens slower on slower cats', () => {
    expect(kittenSpeed(60)).toBe(260);
    expect(kittenSpeed(8)).toBeGreaterThan(kittenSpeed(42));
    expect(kittenSpeed(42)).toBeGreaterThan(kittenSpeed(205));
  });

  it('stretches the travel time into a calm cycle', () => {
    expect(courierCycle(520, 0)).toBeCloseTo(1 / ENCODING.trip.travelShare, 6);
    expect(courierCycle(800, 205)).toBeGreaterThan(courierCycle(800, 42));
  });

  it('places latency on a log scale from 10 to 250 ms', () => {
    expect(latencyPosition(5)).toBe(0);
    expect(latencyPosition(10)).toBe(0);
    expect(latencyPosition(50)).toBeCloseTo(0.5, 6);
    expect(latencyPosition(250)).toBe(1);
    expect(latencyPosition(900)).toBe(1);
    expect(latencyPosition(42)).toBeLessThan(latencyPosition(68));
  });

  it('formats rates', () => {
    expect(formatRate(86)).toBe('86 KB/s');
    expect(formatRate(0.25)).toBe('256 B/s');
    expect(formatRate(2400)).toBe('2.3 MB/s');
  });

  it('wobbles demo traffic by at most ±10 %', () => {
    for (let tick = 0; tick < 20; tick++) {
      const kbps = simulateTraffic(1000, 3, tick);
      expect(kbps).toBeGreaterThanOrEqual(900);
      expect(kbps).toBeLessThanOrEqual(1100);
    }
  });
});
