import { describe, expect, it } from 'vitest';
import { BASE_RULES, DEFAULT_SELECTED, DIRECT_ID, GROUPS, NODES, SITES } from '../data/demo';
import { bundleHiding, deriveRouting, type DeriveInput, type RoutingView } from './derive';
import { MAP } from './geometry';
import { orderedRules, rerouteSite } from './rules';

const input = (patch: Partial<DeriveInput> = {}): DeriveInput => ({
  nodes: NODES,
  groups: GROUPS,
  sites: SITES,
  baseRules: BASE_RULES,
  customRules: [],
  selected: DEFAULT_SELECTED,
  mode: 'rule',
  expanded: null,
  tick: 0,
  ...patch,
});

const route = (view: RoutingView, siteId: string) => {
  const found = view.routeBySite[siteId];
  if (!found) throw new Error(`no route for ${siteId}`);
  return found;
};

describe('deriveRouting: who carries what', () => {
  it('routes every website with the default rules and cats', () => {
    const view = deriveRouting(input());
    const where = (id: string) => `${route(view, id).policy}/${route(view, id).node.id}`;
    expect(where('claude')).toBe('ai/tokyo');
    expect(where('hf')).toBe('ai/tokyo');
    expect(where('youtube')).toBe('stream/us');
    expect(where('spotify')).toBe('stream/us');
    expect(where('github')).toBe('proxy/hk');
    expect(where('scholar')).toBe('proxy/hk');
    expect(where('arxiv')).toBe('proxy/hk');
    expect(where('bilibili')).toBe(`${DIRECT_ID}/${DIRECT_ID}`);
    expect(where('zhihu')).toBe(`${DIRECT_ID}/${DIRECT_ID}`);
  });

  it('follows the selected member of a group', () => {
    const view = deriveRouting(input({ selected: { ...DEFAULT_SELECTED, proxy: 'sg' } }));
    expect(route(view, 'github').node.id).toBe('sg');
    expect(view.loadById.hk?.routes).toHaveLength(0);
  });

  it('keeps loads, policies and totals consistent', () => {
    const view = deriveRouting(input({ tick: 7 }));
    const byLoads = view.loads.reduce((acc, load) => acc + load.kbps, 0);
    const byPolicies = view.policies.reduce((acc, policy) => acc + policy.kbps, 0);
    expect(byLoads).toBeCloseTo(view.totalKBps, 6);
    expect(byPolicies).toBeCloseTo(view.totalKBps, 6);
    expect(view.policies.reduce((acc, policy) => acc + policy.routes.length, 0)).toBe(SITES.length);
  });

  it('sends everything through the Proxy group in global mode', () => {
    const view = deriveRouting(input({ mode: 'global' }));
    expect(view.routes.every((r) => r.policy === 'proxy' && r.node.id === 'hk')).toBe(true);
    expect(view.bypass?.id).toBe('proxy');
  });

  it('sends everything direct in direct mode', () => {
    const view = deriveRouting(input({ mode: 'direct' }));
    expect(view.routes.every((r) => r.policy === DIRECT_ID)).toBe(true);
    expect(view.bypass?.id).toBe(DIRECT_ID);
  });

  it('counts rule hits', () => {
    const view = deriveRouting(input());
    expect(view.ruleHits.r8).toBe(4); // biorxiv, arxiv, nature, stackoverflow
    expect(view.ruleHits.r7).toBe(4);
  });
});

describe('deriveRouting: pills and bundles', () => {
  it('shows the 3 busiest websites per policy and bundles the rest', () => {
    const view = deriveRouting(input());
    const proxy = view.items.filter((item) => item.policy === 'proxy');
    expect(proxy.map((item) => item.key)).toEqual(['github', 'biorxiv', 'arxiv', 'bundle-proxy']);
    expect(proxy[3]?.hidden.map((r) => r.site.id)).toEqual(['nature', 'so', 'gdocs', 'scholar']);
    expect(view.items).toHaveLength(12);
  });

  it('keeps pills apart and on the map', () => {
    const view = deriveRouting(input());
    const ys = view.items.map((item) => item.y);
    for (let i = 1; i < ys.length; i++) expect((ys[i] ?? 0) - (ys[i - 1] ?? 0)).toBeGreaterThanOrEqual(MAP.siteSpacing);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(MAP.siteTop);
    expect(Math.max(...ys)).toBeLessThanOrEqual(MAP.siteBottom);
    expect(view.mapHeight).toBe(MAP.minHeight);
  });

  it('opens a bundle with "Show less" and grows the map when needed', () => {
    const view = deriveRouting(input({ expanded: 'proxy' }));
    const proxy = view.items.filter((item) => item.policy === 'proxy');
    expect(proxy).toHaveLength(8);
    expect(proxy[7]?.kind).toBe('less');
    expect(proxy[7]?.courier).toBeNull();
    expect(view.mapHeight).toBeGreaterThan(MAP.minHeight);
  });

  it('knows which bundle hides a website', () => {
    const rules = orderedRules([], BASE_RULES);
    expect(bundleHiding(SITES, rules, 'rule', 'scholar')).toBe('proxy');
    expect(bundleHiding(SITES, rules, 'rule', 'github')).toBeNull();
    expect(bundleHiding(SITES, rules, 'rule', 'zhihu')).toBe(DIRECT_ID);
  });
});

describe('deriveRouting: stacked bands', () => {
  it('fans out of the Rules cat exactly as wide as the trunk', () => {
    const view = deriveRouting(input({ tick: 3 }));
    const gateSum = view.gates.reduce((acc, gate) => acc + gate.width, 0);
    expect(gateSum).toBeCloseTo(view.totalWidth, 6);
    const first = view.gates[0];
    expect(first?.yFan).toBeCloseTo(MAP.centerY - view.totalWidth / 2 + (first?.width ?? 0) / 2, 6);
  });

  it('balances every cat: bands in = bands out', () => {
    const view = deriveRouting(input({ tick: 5 }));
    for (const policy of view.policies) {
      const inWidth = view.gates.filter((g) => g.rule.target === policy.id).reduce((acc, g) => acc + g.width, 0);
      const outWidth = view.items.filter((item) => item.policy === policy.id).reduce((acc, item) => acc + item.width, 0);
      expect(inWidth).toBeCloseTo(outWidth, 6);
      for (const item of view.items.filter((entry) => entry.policy === policy.id && entry.width > 0)) {
        expect(Math.abs(item.yOut - policy.y)).toBeLessThanOrEqual(outWidth / 2);
      }
    }
  });

  it('adds a gate at the top for a custom rule', () => {
    const youtube = SITES.find((s) => s.id === 'youtube');
    if (!youtube) throw new Error('missing youtube');
    const customRules = rerouteSite([], BASE_RULES, youtube, 'ai');
    const view = deriveRouting(input({ customRules }));
    expect(view.gates).toHaveLength(BASE_RULES.length + 1);
    expect(view.gates[0]?.rule.custom).toBe(true);
    expect(view.gates[0]?.routes.map((r) => r.site.id)).toEqual(['youtube']);
    expect(route(view, 'youtube').policy).toBe('ai');
  });
});

describe('deriveRouting: courier kittens', () => {
  it('sends a kitten along every flowing pill, sized by traffic', () => {
    const view = deriveRouting(input());
    for (const item of view.items) {
      if (item.width > 0) expect(item.courier).not.toBeNull();
    }
    const size = (key: string) => view.items.find((item) => item.key === key)?.courier?.size ?? 0;
    expect(size('youtube')).toBeGreaterThan(size('spotify'));
  });

  it('follows the gates in rule mode and skips them otherwise', () => {
    const ruleView = deriveRouting(input());
    const globalView = deriveRouting(input({ mode: 'global' }));
    const github = (view: RoutingView) => view.items.find((item) => item.key === 'github')?.courier?.path ?? '';
    expect(github(ruleView)).toContain(`L ${MAP.gateRight}`);
    expect(github(globalView)).toContain(`C ${MAP.ctrl.bypass}`);
  });

  it('gives slower cats slower kittens', () => {
    const fast = deriveRouting(input({ selected: { ...DEFAULT_SELECTED, stream: 'hk' } }));
    const slow = deriveRouting(input());
    const cycle = (view: RoutingView) => view.items.find((item) => item.key === 'youtube')?.courier?.cycle ?? 0;
    expect(cycle(slow)).toBeGreaterThan(cycle(fast));
  });
});
