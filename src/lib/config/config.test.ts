import { describe, expect, it } from 'vitest';
import sample from '../../../fixtures/sample-config.yaml?raw';
import { COAT_COLORS } from '../../theme';
import { domainEvaluator, domainName } from './evaluate';
import { parseConfig } from './parse';
import { configBlocks, configChainLabel, configuredPick, configView, policyId } from './view';

const config = parseConfig(sample);
const evaluator = domainEvaluator(config);

describe('config parser', () => {
  it('keeps fixture names, nested references, providers and ordered rules', () => {
    expect(config.nodes.some((node) => node.name === '🇺🇸 美国 01')).toBe(true);
    expect(config.groups.find((group) => group.name === '📺 流媒体')?.members[0]).toBe('🇭🇰 香港节点');
    expect(config.groups.find((group) => group.name === '🇺🇸 美国节点')?.filter).toBe('(?i)美国|US');
    expect(config.providers.map((item) => item.name)).toContain('airport');
    expect(config.ruleProviders).toContainEqual({ name: 'cncidr', behavior: 'ipcidr' });
    expect(config.rules[14]?.value).toBe('((DST-PORT,443),(NETWORK,UDP))');
    expect(config.rules[18]?.options).toEqual(['no-resolve']);
  });

  it('keeps none of the credential, URL, or server markers from the sample file', () => {
    const output = JSON.stringify(config);
    for (const secret of ['FAKE-', 'example.com', '192.0.2.10', 'gstatic.com']) expect(output).not.toContain(secret);
  });

  it('supports merge keys and keeps only named links and filters', () => {
    const parsed = parseConfig(`
common: &common { type: select, proxies: [DIRECT, Tokyo] }
proxies:
  - { name: Tokyo, type: ss, dialer-proxy: Front, server: hidden.invalid }
proxy-groups:
  - <<: *common
    name: Front
    exclude-filter: bad
    default-selected: Tokyo
`);
    expect(parsed.nodes).toEqual([{ name: 'Tokyo', type: 'ss', via: 'Front' }]);
    expect(parsed.groups[0]).toMatchObject({ members: ['DIRECT', 'Tokyo'], defaultMember: 'Tokyo', excludeFilter: 'bad' });
  });

  it('rejects malformed YAML and files without routing declarations', () => {
    expect(() => parseConfig('rules: [')).toThrow();
    expect(() => parseConfig('mode: rule\nsecret: hidden')).toThrow();
  });
});

describe('offline routing', () => {
  it.each([
    ['claude.ai', 5, '🤖 AI', 'match', [4], '🇺🇸 美国 01'],
    ['youtube.com', 10, '📺 流媒体', 'likely', [4, 9], '🇭🇰 香港 01'],
    ['arxiv.org', 20, '🐟 漏网之鱼', 'match', [4, 9, 10, 11, 16, 18], '🇭🇰 香港 01'],
  ] as const)('explains the fixture route for %s', (host, num, target, result, earlier, leaf) => {
    const route = evaluator.route(host);
    expect([route.rule?.num, route.target, route.result]).toEqual([num, target, result]);
    expect(route.earlier.map((rule) => rule.num)).toEqual(earlier);
    expect(configuredPick(target, configView(config, { hosts: [], expanded: null }).index).leaf).toBe(leaf);
  });

  it('combines nested logical rules and distinguishes IP and process uncertainty', () => {
    expect(evaluator.evaluate(config.rules[14]!, 'example.org')).toBe('no');
    expect(evaluator.evaluate({ type: 'AND', value: '((RULE-SET,reject),(DST-PORT,443))', options: [] }, 'example.org')).toBe('unknown');
    expect(evaluator.evaluate({ type: 'OR', value: '((NOT,((NETWORK,UDP))),(PROCESS-NAME,test))', options: [] }, 'example.org')).toBe('match');
    expect(evaluator.evaluate({ type: 'AND', value: '((IP-CIDR,192.0.2.0/24,no-resolve),(DST-PORT,443))', options: [] }, 'example.org')).toBe('no');
    expect(evaluator.evaluate({ type: 'DOMAIN-REGEX', value: '(?i)^EXAMPLE\\.ORG$', options: [] }, 'example.org')).toBe('match');
  });

  it('normalizes a typed domain or web URL without interpreting other protocols', () => {
    expect(domainName('https://Maps.Google.com:443/a')).toBe('maps.google.com');
    expect(domainName('Bücher.example')).toBe('xn--bcher-kva.example');
    expect(domainName('file:///etc/hosts')).toBe('');
    expect(domainName('https://me:secret@example.org')).toBe('');
  });
});

describe('config map view', () => {
  it('merges only adjacent targets and uses the first target order', () => {
    const blocks = configBlocks(config.rules);
    expect(blocks[0]?.rules.map((rule) => rule.num)).toEqual([1, 2, 3]);
    expect(blocks.find((block) => block.rules.some((rule) => rule.num === 5))?.rules.map((rule) => rule.num)).toEqual([5, 6, 7, 8, 9]);
    const { view } = configView(config, { hosts: [], expanded: null });
    expect(view.policies[0]?.id).toBe('direct');
    expect(view.policies.map((policy) => policy.name)).not.toContain('🇭🇰 香港节点');
    expect(view.policyById[policyId('🤖 AI')]?.config?.count).toBe(5);
    expect(view.items.every((item) => !item.courier && (item.width === 0 || item.width === 3))).toBe(true);
  });

  it('keeps overflow rule indices and can reveal a host from a bundle', () => {
    const rules = Array.from({ length: 21 }, (_, i) => `  - DOMAIN,site-${i}.test,${i % 2 ? 'DIRECT' : 'REJECT'}`);
    const large = parseConfig(`rules:\n${rules.join('\n')}\n  - MATCH,DIRECT`);
    const { view, blockByRule, gateSources } = configView(large, { hosts: ['site-20.test'], expanded: null, reveal: 'site-20.test' });
    expect(view.gates).toHaveLength(14);
    expect(blockByRule.get(21)).toBe('overflow');
    expect(gateSources.at(-1)?.rules[0]?.num).toBe(14);
    expect(view.items.some((item) => item.key === 'site-20.test')).toBe(true);
  });

  it('marks a select group candidate automatic when a nested group decides it', () => {
    const { view, index } = configView(config, { hosts: [], expanded: null });
    const name = '🚀 节点选择';
    const pick = configuredPick(name, index);
    expect(pick).toMatchObject({ auto: true, leaf: '🇭🇰 香港 01' });
    expect(view.policyById[policyId(name)]?.config).toMatchObject({ auto: true, tag: 'auto' });
    expect(configChainLabel(pick.chain, index)).toBe('🚀 节点选择 (default) → ♻️ 自动选择 (auto) → 🇭🇰 香港 01');
    expect(view.policyById[policyId('🤖 AI')]?.config?.tag).toBe('default');
    expect(view.policyById[policyId('📺 流媒体')]?.config?.rim[0]).toMatchObject({ kind: 'group', auto: true, fur: 'ginger' });
  });

  it('keeps gate labels short and describes uncertainty in words on site pills', () => {
    const { view } = configView(config, { hosts: [], expanded: null });
    expect(view.gates.find((gate) => gate.config?.num === '#15')?.config?.label).toBe('and');
    expect(view.gates.find((gate) => gate.config?.num === '#5–9')?.config?.label).toBe('suffix ×3');
    expect(view.routeBySite['claude.ai']?.configLabel).toBe('claude.ai routes to 🤖 AI by rule 5. Could be caught earlier by rule 4 (rule set not loaded).');
  });

  it('assigns distinct colors to the sample cats and keeps new labels above 4.5:1 contrast', () => {
    const { index } = configView(config, { hosts: [], expanded: null });
    const cats = [...index.nodes.values()];
    expect(new Set(cats.map((cat) => cat.fur)).size).toBe(cats.length);

    function luminance(hex: string) {
      const weights = [0.2126, 0.7152, 0.0722];
      return weights.reduce((sum, weight, index) => {
        const srgb = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
        const light = srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
        return sum + weight * light;
      }, 0);
    }

    for (const fur of ['cream', 'sage', 'rose', 'sky'] as const) {
      const { ink, soft } = COAT_COLORS[fur];
      expect((luminance(soft) + 0.05) / (luminance(ink) + 0.05), fur).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(['direct', 'global'])('bypasses rules in %s mode', (mode) => {
    const { view, outcomes } = configView({ ...config, mode }, { hosts: [], expanded: null });
    const target = mode.toUpperCase();
    expect(view.bypass?.name).toBe(target);
    expect(outcomes.get('claude.ai')).toMatchObject({ rule: null, target, earlier: [] });
    if (mode === 'global') expect(view.bypass?.config?.kind).toBe('unknown');
  });
});
