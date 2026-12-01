import { describe, expect, it } from 'vitest';
import { DIRECT_ID, GROUPS } from '../data/demo';
import {
  bypassTrip,
  dragPreviewPath,
  fanPath,
  gateCenters,
  gateTrip,
  hitPolicy,
  MAP,
  policyLayout,
  sitePath,
  trackX,
} from './geometry';

describe('policyLayout', () => {
  const layout = policyLayout(GROUPS);

  it('stacks the baskets and puts DIRECT below them', () => {
    expect(layout.basketTop).toEqual({ ai: 16, stream: 184, proxy: 352 });
    expect(layout.anchor).toEqual({ ai: 104, stream: 272, proxy: 440, [DIRECT_ID]: 590 });
    expect(layout.baseHeight).toBe(MAP.minHeight);
  });

  it('works without groups', () => {
    expect(policyLayout([]).anchor[DIRECT_ID]).toBe(MAP.centerY);
  });
});

describe('gateCenters', () => {
  it('centres the gate column on the Rules cat', () => {
    const centers = gateCenters(8, MAP.minHeight);
    expect(centers[0]).toBe(155);
    expect(centers[1]).toBe(205);
    expect(centers[7]).toBe(505);
  });

  it('packs gates tighter when there are many rules, and keeps them on the map', () => {
    const centers = gateCenters(14, MAP.minHeight);
    expect((centers[1] ?? 0) - (centers[0] ?? 0)).toBe(38);
    expect(Math.min(...centers)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...centers)).toBeLessThanOrEqual(MAP.minHeight - 8);
  });
});

describe('paths', () => {
  it('builds band paths between fixed columns', () => {
    expect(fanPath(310.25, 155)).toBe('M210 310.3 C 255 310.3, 255 155, 300 155');
    expect(sitePath(104, 82)).toBe('M668 104 C 764 104, 764 82, 860 82');
  });

  it('measures courier trips', () => {
    const viaGate = gateTrip(330, 155, 104, 104, 82);
    expect(viaGate.path.startsWith(`M${MAP.laptopRight} ${MAP.centerY}`)).toBe(true);
    // At least as long as the straight distance from the laptop to the pill.
    expect(viaGate.length).toBeGreaterThan(MAP.siteLeft - MAP.laptopRight);
    const bypass = bypassTrip(440, 440, 440);
    expect(bypass.path).toContain(`C ${MAP.ctrl.bypass}`);
    expect(bypass.length).toBeGreaterThan(MAP.siteLeft - MAP.laptopRight);
  });

  it('draws the drag preview from the pill to the pointer', () => {
    expect(dragPreviewPath({ x: 860, y: 82 }, { x: 668, y: 440 })).toBe('M860 82 C 764 82, 764 440, 668 440');
  });

  it('places faster cats further left on the track', () => {
    expect(trackX(0)).toBe(MAP.trackLeft);
    expect(trackX(1)).toBe(MAP.trackLeft + MAP.trackWidth);
  });
});

describe('hitPolicy', () => {
  const layout = policyLayout(GROUPS);

  it('finds the basket under the pointer, with a small margin', () => {
    expect(hitPolicy({ x: 640, y: 90 }, layout)).toBe('ai');
    expect(hitPolicy({ x: 530, y: 190 }, layout)).toBe('stream');
    expect(hitPolicy({ x: 700, y: 500 }, layout)).toBe('proxy');
  });

  it('finds the DIRECT cat by distance', () => {
    expect(hitPolicy({ x: 650, y: 600 }, layout)).toBe(DIRECT_ID);
    expect(hitPolicy({ x: 640, y: 660 }, layout)).toBeNull();
  });

  it('returns null away from every target', () => {
    expect(hitPolicy({ x: 300, y: 300 }, layout)).toBeNull();
    expect(hitPolicy({ x: 640, y: 175 }, layout)).toBe('ai'); // gap between baskets is covered by the margin
  });
});
