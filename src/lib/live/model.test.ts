import { describe, expect, it } from 'vitest';
import { dialerPositions } from '../geometry';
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

  it('draws long chains left to right with room before the exit cat', () => {
    expect(dialerPositions(3)).toEqual([536, 566, 596]);
    expect(dialerPositions(1)).toEqual([596]);
  });
});
