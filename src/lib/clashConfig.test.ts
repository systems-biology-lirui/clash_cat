import { describe, expect, it } from 'vitest';
import { configMap, parseClashConfig } from './clashConfig';

describe('parseClashConfig', () => {
  it('keeps names and group references while dropping connection credentials', () => {
    const config = parseClashConfig(`
mode: rule
secret: controller-test-secret
proxies:
  - { name: Tokyo, type: ss, server: proxy.invalid, password: test-password }
proxy-groups:
  - name: Proxy
    type: select
    proxies: [Fallback, Tokyo, DIRECT, Tokyo]
    default-selected: Tokyo
    use: [Subscription]
    include-all-providers: true
  - { name: Fallback, type: fallback, include-all-proxies: true }
proxy-providers:
  Subscription: { type: http, url: 'https://sub.invalid/token' }
`);
    expect(config).toEqual({
      mode: 'rule',
      nodes: [{ name: 'Tokyo', type: 'ss' }],
      groups: [
        {
          name: 'Proxy', type: 'select', members: ['Fallback', 'Tokyo', 'DIRECT'],
          providers: ['Subscription'], includeProxies: false, includeProviders: true, defaultMember: 'Tokyo',
        },
        {
          name: 'Fallback', type: 'fallback', members: [],
          providers: [], includeProxies: true, includeProviders: false, defaultMember: '',
        },
      ],
      providers: ['Subscription'],
      rules: [],
    });
  });

  it('preserves priority, direct node targets, option order and commas inside rule values', () => {
    const { rules } = parseClashConfig(`
rules:
  - AND,((DOMAIN,example.com),(NETWORK,UDP)),REJECT
  - DOMAIN-REGEX,^[a-z]{1,3}\\.example$,Tokyo
  - IP-CIDR,192.0.2.0/24,DIRECT,src,no-resolve
  - SUB-RULE,(NETWORK,tcp),Example
  - MATCH,Proxy
`);
    expect(rules).toEqual([
      { num: 1, type: 'AND', value: '((DOMAIN,example.com),(NETWORK,UDP))', target: 'REJECT', options: [] },
      { num: 2, type: 'DOMAIN-REGEX', value: '^[a-z]{1,3}\\.example$', target: 'Tokyo', options: [] },
      { num: 3, type: 'IP-CIDR', value: '192.0.2.0/24', target: 'DIRECT', options: ['src', 'no-resolve'] },
      { num: 4, type: 'SUB-RULE', value: '(NETWORK,tcp)', target: 'Example', options: [] },
      { num: 5, type: 'MATCH', value: '', target: 'Proxy', options: [] },
    ]);
  });

  it('accepts YAML aliases and merges used by policy groups', () => {
    const config = parseClashConfig(`
common: &common { type: select, proxies: [DIRECT] }
proxy-groups:
  - <<: *common
    name: Proxy
`);
    expect(config.groups[0]).toMatchObject({ name: 'Proxy', type: 'select', members: ['DIRECT'] });
  });

  it('rejects malformed YAML and files without Clash routing data', () => {
    expect(() => parseClashConfig('rules: [')).toThrow();
    expect(() => parseClashConfig('mode: rule\nsecret: example')).toThrow();
  });

  it('draws every group, counts only its own rules and keeps sub-rules separate', () => {
    const config = parseClashConfig(`
proxies:
  - { name: Tokyo, type: ss, dialer-proxy: Front }
proxy-groups:
  - { name: Proxy, type: select, proxies: [Tokyo] }
  - { name: Front, type: select, use: [provider] }
rules:
  - DOMAIN,local.example,DIRECT
  - DOMAIN,remote.example,Proxy
  - SUB-RULE,(NETWORK,tcp),Proxy
  - MATCH,Proxy
`);
    const { lanes, groups, nodes } = configMap(config);
    expect(lanes.map(({ id, count }) => [id, count])).toEqual([
      ['policy:Proxy', 2],
      ['policy:Front', 0],
      ['sub-rule:Proxy', 1],
      ['policy:DIRECT', 1],
    ]);
    expect(groups.get('Front')?.providers).toEqual(['provider']);
    expect(nodes.get('Tokyo')?.via).toBe('Front');
  });
});
