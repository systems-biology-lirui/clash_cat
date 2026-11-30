import { describe, expect, it } from 'vitest';
import { BASE_RULES, DIRECT_ID, NODES, SITES } from '../data/demo';
import { reducer, initialState } from '../state/reducer';
import { deriveRouting, type DeriveInput } from './derive';
import { bandWidth, kittenSize, kittenSpeed, latencyTone } from './encodings';
import { courierPathLength, nodePositions, sitePositions } from './geometry';

const input = (patch: Partial<DeriveInput> = {}): DeriveInput => ({
  nodes: NODES,
  sites: SITES,
  baseRules: BASE_RULES,
  customRules: [],
  mode: 'rule',
  globalNodeId: 'tokyo',
  tick: 0,
  ...patch,
});

describe('deriveRouting', () => {
  it('routes every website with the default rules', () => {
    const view = deriveRouting(input());
    const nodeOf = (siteId: string) => view.routeBySite[siteId]?.node.id;
    expect(nodeOf('claude')).toBe('tokyo');
    expect(nodeOf('github')).toBe('tokyo');
    expect(nodeOf('scholar')).toBe('hk');
    expect(nodeOf('biorxiv')).toBe('sg');
    expect(nodeOf('youtube')).toBe('us');
    expect(nodeOf('bilibili')).toBe(DIRECT_ID);
    expect(nodeOf('zhihu')).toBe(DIRECT_ID);
  });

  it('keeps node loads consistent with the routes', () => {
    const view = deriveRouting(input({ tick: 7 }));
    const sum = view.loads.reduce((acc, load) => acc + load.kbps, 0);
    expect(sum).toBeCloseTo(view.totalKBps, 6);
    expect(view.loads.reduce((acc, load) => acc + load.routes.length, 0)).toBe(SITES.length);
  });

  it('sends everything through one cat in global mode', () => {
    const view = deriveRouting(input({ mode: 'global', globalNodeId: 'hk' }));
    expect(view.routes.every((route) => route.node.id === 'hk')).toBe(true);
  });

  it('sends everything direct in direct mode', () => {
    const view = deriveRouting(input({ mode: 'direct' }));
    expect(view.routes.every((route) => route.node.id === DIRECT_ID)).toBe(true);
  });
});

describe('reducer', () => {
  it('reroutes a website by adding a custom rule', () => {
    const youtube = SITES.find((s) => s.id === 'youtube');
    if (!youtube) throw new Error('missing youtube');
    const state = reducer(initialState, { type: 'reroute', site: youtube, nodeId: 'tokyo' });
    expect(state.customRules).toHaveLength(1);
    expect(state.focus).toEqual({ kind: 'site', id: 'youtube' });
    const view = deriveRouting(input({ customRules: state.customRules }));
    expect(view.routeBySite.youtube?.node.id).toBe('tokyo');
  });

  it('ignores rerouting outside rule mode', () => {
    const youtube = SITES.find((s) => s.id === 'youtube');
    if (!youtube) throw new Error('missing youtube');
    const global = reducer(initialState, { type: 'setMode', mode: 'global' });
    expect(reducer(global, { type: 'reroute', site: youtube, nodeId: 'tokyo' })).toBe(global);
  });

  it('picks the global cat when a cat is clicked in global mode', () => {
    const global = reducer(initialState, { type: 'setMode', mode: 'global' });
    expect(reducer(global, { type: 'clickNode', nodeId: 'us' }).globalNodeId).toBe('us');
  });

  it('toggles focus off when the same thing is clicked twice', () => {
    const once = reducer(initialState, { type: 'toggleFocus', focus: { kind: 'site', id: 'github' } });
    const twice = reducer(once, { type: 'toggleFocus', focus: { kind: 'site', id: 'github' } });
    expect(once.focus).not.toBeNull();
    expect(twice.focus).toBeNull();
  });
});

describe('encodings', () => {
  it('maps latency to tones', () => {
    expect(latencyTone(42)).toBe('fast');
    expect(latencyTone(118)).toBe('ok');
    expect(latencyTone(205)).toBe('slow');
  });

  it('grows bands and kittens with traffic, within limits', () => {
    expect(bandWidth(0)).toBe(0);
    expect(bandWidth(100)).toBeLessThan(bandWidth(2000));
    expect(bandWidth(1e9)).toBe(34);
    expect(kittenSize(0)).toBe(16);
    expect(kittenSize(1e9)).toBe(40);
  });

  it('makes kittens slower on slower nodes', () => {
    expect(kittenSpeed(8)).toBeGreaterThan(kittenSpeed(42));
    expect(kittenSpeed(42)).toBeGreaterThan(kittenSpeed(205));
  });
});

describe('geometry', () => {
  it('lays out nodes on an arc and sites in a column', () => {
    const nodes = nodePositions(5);
    expect(nodes).toHaveLength(5);
    expect(nodes[2]?.x).toBeGreaterThan(nodes[0]?.x ?? 0);
    expect(sitePositions(7)).toEqual([48, 142, 236, 330, 424, 518, 612]);
  });

  it('measures courier paths', () => {
    const [first] = nodePositions(5);
    if (!first) throw new Error('no node');
    expect(courierPathLength(first, 48)).toBeGreaterThan(700);
  });
});
