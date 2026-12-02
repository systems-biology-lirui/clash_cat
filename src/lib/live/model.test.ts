import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { dialerEdits, shortNodeName, siteIdentity } from './presentation';
import { dialerLeg, dialerPositions } from '../geometry';
import { liveMap, watchedDomain, type CoreSnapshot } from './model';

const current: CoreSnapshot = {
  time: 3000,
  mode: 'rule',
  proxies: {
    Entry: { type: 'Shadowsocks' },
    Other: { type: 'Shadowsocks' },
    Middle: { type: 'Shadowsocks', 'dialer-proxy': 'Entry pool' },
    Exit: { type: 'Shadowsocks', 'dialer-proxy': 'Middle' },
    'Entry pool': { type: 'URLTest', now: 'Entry', all: ['Other', 'Entry'] },
    Proxy: { type: 'Selector', now: 'Other', all: ['Exit', 'Other'] },
  },
  connections: [{
    id: 'example', metadata: { host: 'WWW.Example.com' }, chains: ['Exit', 'Proxy'],
    rule: 'DomainSuffix', rulePayload: 'example.com', upload: 1024, download: 5120,
  }],
  rules: [{ type: 'DomainSuffix', payload: 'example.com', proxy: 'Proxy' }],
};

describe('local dashboard', () => {
  it('removes internal transport traffic while keeping independent visits to the same IP', () => {
    const connection = current.connections[0];
    const internal = { ...connection, id: 'transport', metadata: { destinationIP: '192.0.2.1', type: 'Inner' } };
    const previous = { ...current, time: 1000, connections: [] };
    const view = liveMap({ ...current, connections: [connection, internal] }, previous, [], null);
    expect(view.entries.size).toBe(1);
    expect(view.view.totalKBps).toBe(3);
    const visit = { ...internal, id: 'client', metadata: { ...internal.metadata, type: 'Tun' } };
    expect(liveMap({ ...current, connections: [connection, internal, visit] }, previous, [], null).entries.size).toBe(2);
  });
  it('uses connection counters and the observed exit with the current dialer pick', () => {
    const earlier = { ...current, time: 1000, connections: [{ ...current.connections[0], download: 1024, upload: 1024 }] };
    const { view, chains, entries } = liveMap(current, earlier, [], null);
    expect(view.totalKBps).toBe(2);
    const [policy] = view.policies;
    expect(policy.node.name).toBe('Exit');
    expect(view.gates[0].width).toBe(view.totalWidth);
    expect(chains.get(policy.id)).toMatchObject([{ name: 'Middle' }, { name: 'Entry pool', leaf: 'Entry' }]);
    expect([...entries.values()][0].path).toEqual(['Proxy', 'Exit']);
  });

  it('keeps watched domains without traffic visible, including beyond three pills', () => {
    const watched = Array.from({ length: 7 }, (_, i) => `watch${i}.example.com`);
    const { view } = liveMap(current, null, watched, null);
    expect(view.items.filter((pill) => pill.route?.watched).map((pill) => pill.route?.site.host)).toEqual(watched);
    expect(view.items.filter((pill) => pill.route?.watched).every((pill) => pill.width === 0)).toBe(true);
    expect(watchedDomain('https://EXAMPLE.COM/help')).toBe('example.com');
    expect(watchedDomain('http://127.0.0.1/')).toBe('');
  });

  it('ranks a collapsed bundle by its combined rate and carries its width through the chain', () => {
    const snapshot = { ...current, connections: [0, 1, 4, 3, 3].map((download, i) => ({
      ...current.connections[0], id: String(i), metadata: { host: `site${i}.example` }, upload: 0, download,
    })) };
    const earlier = { ...snapshot, time: 2000, connections: [] };
    const { view } = liveMap(snapshot, earlier, [], null);
    const bundle = view.items.find(item => item.kind === 'bundle')!;
    expect(bundle.kbps).toBe(6 / 1024);
    expect(bundle.width).toBeGreaterThan(Math.max(...view.items.filter(item => item.route).map(item => item.width)));
    expect(view.totalKBps).toBe(11 / 1024);
    expect(view.totalWidth).toBeCloseTo(view.items.reduce((sum, item) => sum + item.width, 0));
    expect(view.gates[0].width).toBeCloseTo(view.totalWidth);
    expect(view.links?.every(link => link.width === view.totalWidth)).toBe(true);
    const expanded = liveMap(snapshot, earlier, [], bundle.policy).view;
    const ties = expanded.items.filter(item => item.kbps === 3 / 1024);
    expect(ties).toHaveLength(2);
    expect(ties[0].width).toBe(ties[1].width);
    expect(expanded.totalKBps).toBe(view.totalKBps);
  });

  it('connects named dialers to the exit even when the entry has no websites of its own', () => {
    const previous = { ...current, time: 1000, connections: [] };
    const { view } = liveMap(current, previous, [], null);
    const entry = view.policyById['group:Entry pool'];
    const middle = view.policyById['group:Middle'];
    const exit = view.policyById['group:Proxy'];
    expect(entry.node.name).toBe('Entry');
    expect(entry.routes).toHaveLength(0);
    expect(view.links?.filter(link => link.width > 0).map(link => [link.from, link.to])).toEqual([
      [entry.id, middle.id], [middle.id, exit.id],
    ]);
    expect(view.gates[0].branches?.[0].y).toBe(entry.y);
    const path = view.items[0].courier!.path;
    for (const leg of [dialerLeg(entry, middle), dialerLeg(middle, exit)]) {
      expect(path).toContain(leg.path.replace(/^M/, 'L'));
    }
  });

  it('uses the FRONT selector and does not connect a different observed member to OUT', () => {
    const base = current.connections[0];
    const snapshot = { ...current, proxies: { ...current.proxies, FRONT: { type: 'Selector', all: ['Entry', 'Other'], now: 'Entry' },
      OUT: { type: 'Selector', all: ['Exit'], now: 'Exit' }, Exit: { type: 'SS', 'dialer-proxy': 'FRONT' } },
      connections: [{ ...base, chains: ['Exit', 'OUT'] }, { ...base, id: 'old', chains: ['Other', 'FRONT'] }] };
    const { view } = liveMap(snapshot, null, [], null);
    expect(view.links).toHaveLength(1);
    const link = view.links![0];
    expect(view.policyById[link.from].node.name).toBe('Entry');
    expect(view.policyById[link.to].name).toBe('OUT');
    const plain = { ...snapshot, proxies: { ...snapshot.proxies, Exit: { type: 'SS' } } };
    expect(liveMap(plain, null, [], null).view.links).toEqual([]);
  });

  it('groups subdomains only when their observed chain and rule agree', () => {
    const original = current.connections[0];
    const live = { ...current, connections: [original, { ...original, id: 'second', metadata: { host: 'cdn.example.com' } },
      { ...original, id: 'third', metadata: { host: 'api.example.com' }, chains: ['Other', 'Proxy'] }] };
    const { entries } = liveMap(live, null, [], null);
    expect([...entries.values()].map((entry) => entry.hosts)).toEqual([
      ['www.example.com', 'cdn.example.com'], ['api.example.com'],
    ]);
    expect(siteIdentity('rr5.googlevideo.com').label).toBe('YouTube Video');
    expect(siteIdentity('103.232.93.10').label).toBe('IP · 103.232.93.10');
    expect(shortNodeName('🇭🇰 HK香港高速01x')).toBe('Hong Kong 01');
  });

  it('uses the reported rule through nested selections and shows unmatched rules honestly', () => {
    const original = current.connections[0];
    const nested = { ...current, connections: [{ ...original, chains: ['Exit', 'Proxy', 'Parent'] }] };
    expect([...liveMap(nested, null, [], null).entries.values()][0].rule?.num).toBe(1);
    const unknown = { ...current, connections: [{ ...original, rule: 'IPCIDR6', rulePayload: '2001:db8::/32' }] };
    const { view, entries } = liveMap(unknown, null, [], null);
    expect(view.gates.some((gate) => gate.config?.label === 'Rule unknown')).toBe(true);
    expect([...entries.values()][0]).toMatchObject({ rule: null, path: ['Proxy', 'Exit'], reported: 'IPCIDR6 · 2001:db8::/32' });
  });

  it('keeps website positions when rates and controller connection order change', () => {
    const hosts = ['chatgpt.com', 'claude.ai', 'github.com', 'cdn.example.net'];
    const entries = hosts.map((host, index) => ({ ...current.connections[0], id: host, metadata: { host }, download: 2048 * index }));
    const snapshot = { ...current, connections: entries };
    const next = { ...snapshot, time: 5000, connections: [...entries].reverse().map(entry => ({ ...entry, download: entry.download + 8192 })) };
    const layout = (data: ReturnType<typeof liveMap>) => data.view.items.map(item => [item.key, item.y]);
    expect(layout(liveMap(next, snapshot, ['claude.ai'], null))).toEqual(layout(liveMap(snapshot, null, ['claude.ai'], null)));
    expect(liveMap(next, snapshot, ['claude.ai'], null).view.items[0].route?.site.host).toBe('claude.ai');
  });

  it('retains a failed website path without attributing live traffic', () => {
    const host = 'www.example.com';
    const { view, entries } = liveMap({ ...current, connections: [] }, current, [host], null,
      new Map([[host, current.connections[0]]]), new Set([host]));
    expect([...entries.values()][0]).toMatchObject({ active: false, rate: 0, failed: true, path: ['Proxy', 'Exit'] });
    expect(view.items[0].route?.failed).toBe(true);
    expect(view.policies[0].node.name).toBe('Exit');
    expect(view.totalWidth).toBe(0);
  });

  it('exports explicit dialer edits from entry to exit without duplicate nodes', () => {
    expect(parse(dialerEdits(['Entry', '中转', 'Exit']))).toEqual({ proxies: [
      { name: 'Entry', 'dialer-proxy': '' }, { name: '中转', 'dialer-proxy': 'Entry' }, { name: 'Exit', 'dialer-proxy': '中转' },
    ] });
    expect(dialerEdits(['Entry', 'Entry'])).toBe('');
  });

  it('draws long chains left to right with room before the exit cat', () => {
    expect(dialerPositions(3)).toEqual([536, 566, 596]);
    expect(dialerPositions(1)).toEqual([596]);
  });
});
