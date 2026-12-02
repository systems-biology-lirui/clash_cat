import { describe, expect, it } from 'vitest';
import yaml from '../../../fixtures/sample-config.yaml?raw';
import json from '../../../fixtures/sample-recording.json?raw';
import { parseConfig } from './parse';
import { parseRecording } from './recording';
import { dialerChain, prepareReplay, registrableDomain } from './replay';
import { configIndex } from './view';

const config = parseConfig(yaml);
const recording = parseRecording(json);
const replay = prepareReplay(config, recording);

describe('recording parser', () => {
  it('keeps only the documented fields', () => {
    expect(json).toContain('FAKE-PRIVATE-NOTE');
    expect(JSON.stringify(recording)).not.toContain('FAKE-PRIVATE-NOTE');
  });

  it('loads two valid samples and reports one skipped sample', () => {
    const mixed = parseRecording(JSON.stringify({ ...recording, samples: [
      { t: 0, host: 'WWW.EXAMPLE.COM', down: 2, up: 0 },
      { t: 1, host: 'bad.example.com', down: 2, up: 0 },
      { t: 5, host: 'good.example.com', down: 2, up: 0 },
    ] }));
    expect(mixed.skipped).toBe(1);
    expect(mixed.samples.map(({ host }) => host)).toEqual(['www.example.com', 'good.example.com']);
  });

  it.each([1700000000, '2026-01-01T00:00:00Z', '5', 0.5])('rejects invalid relative time %j', (t) => {
    const sample = { ...recording.samples[0], t };
    expect(() => parseRecording(JSON.stringify({ ...recording, samples: [sample] })))
      .toThrow('Could not read this traffic recording.');
  });
});

describe('replay', () => {
  it('pins gates and pills and conserves band widths across all buckets', () => {
    const first = replay.collapsed(0).view;
    const gates = (view: typeof first) => view.gates.map((gate) => [gate.rule.id, gate.y]);
    const pills = (view: typeof first) => view.items.map((item) => [item.key, item.y]);
    for (let i = 0; i < replay.count; i++) {
      const { view } = replay.collapsed(i);
      expect(gates(view)).toEqual(gates(first));
      expect(pills(view)).toEqual(pills(first));
      expect(view.totalWidth).toBe(view.items.reduce((sum, item) => sum + item.width, 0));
      for (const policy of view.policies) {
        const incoming = view.gates.flatMap((gate) => gate.branches ?? [])
          .filter((branch) => branch.target === policy.id).reduce((sum, branch) => sum + branch.width, 0);
        const outgoing = view.items.filter((item) => item.policy === policy.id).reduce((sum, item) => sum + item.width, 0);
        expect(incoming + (view.unassigned?.find((entry) => entry.policy.id === policy.id)?.width ?? 0)).toBe(outgoing);
      }
    }
    const late = [...replay.groupById.values()].find((group) => group.hosts.some(({ host }) => host === 'late.example.org'));
    expect(late).toBeDefined();
    expect(first.routeBySite[late!.id].width).toBe(0);
    expect(replay.collapsed(119).view.routeBySite[late!.id].width).toBeGreaterThan(0);
  });

  it('groups by registrable domain and route and ranks the visible groups by total bytes', () => {
    const groups = [...replay.groupById.values()];
    const byHost = (host: string) => groups.find((group) => group.hosts.some((item) => item.host === host));
    expect(byHost('google.example.com')?.outcome.rule?.num).toBe(14);
    expect(byHost('www.example.com')?.outcome.rule?.num).toBe(20);
    expect(byHost('google.example.com')).not.toBe(byHost('www.example.com'));
    expect(registrableDomain('www.example.co.uk')).toBe('example.co.uk');
    const { view } = replay.collapsed(0);
    const bundle = view.items.find((item) => item.kind === 'bundle')!;
    const expected = groups.filter((group) => group.outcome.target === view.policyById[bundle.policy].name)
      .sort((a, b) => b.total - a.total).map((group) => group.id);
    expect(view.items.filter((item) => item.policy === bundle.policy).slice(0, 3).map((item) => item.key)).toEqual(expected.slice(0, 3));
    expect(bundle.hidden.map((route) => route.site.id)).toEqual(expected.slice(3));
  });

  it('keeps the busiest 13 blocks and conserves each overflow branch', () => {
    const nodes = Array.from({ length: 17 }, (_, i) => ({ name: `Node ${i}`, type: 'ss', via: '' }));
    const model = { ...config, nodes, groups: [], rules: nodes.map((node, i) => ({
      num: i + 1, type: 'DOMAIN', value: `host-${i}.example.org`, target: node.name, options: [],
    })) };
    const samples = model.rules.map((rule) => ({ t: 0, host: rule.value, down: rule.num * 100000, up: 0 }));
    const { view } = prepareReplay(model, { ...recording, samples }).collapsed(0);
    expect(view.gates.map((gate) => gate.rule.id)).toEqual([
      ...Array.from({ length: 13 }, (_, i) => `block:${i + 5}`), 'overflow',
    ]);
    const overflow = view.gates.at(-1)!;
    expect(overflow.config?.label).toBe('+4 quiet rules');
    expect(overflow.branches?.reduce((sum, branch) => sum + branch.width, 0)).toBe(overflow.width);
  });

  it('resolves node, automatic, provider and loop hops', () => {
    const index = configIndex(parseConfig(`
proxies:
  - {name: A, type: ss, dialer-proxy: B}
  - {name: B, type: ss, dialer-proxy: Auto}
  - {name: C, type: ss, dialer-proxy: Remote}
  - {name: D, type: ss, dialer-proxy: D}
proxy-groups:
  - {name: Auto, type: url-test, proxies: [C]}
proxy-providers:
  Remote: {type: http}
`));
    const [node, auto, provider] = dialerChain('A', index);
    expect(node).toMatchObject({ name: 'B', kind: 'ss', auto: false });
    expect(auto).toMatchObject({ name: 'Auto', kind: 'url-test', auto: true });
    expect(provider).toMatchObject({ name: 'Remote', kind: 'provider', fur: undefined });
    expect(dialerChain('D', index)).toMatchObject([{ name: 'D', kind: 'loop' }]);
  });
});
