import { describe, expect, it } from 'vitest';
import { BASE_RULES, DIRECT_ID, SITES } from '../data/demo';
import type { Rule, Site } from '../types';
import { hasDomainSuffix, matchRule, normalizeHost, rerouteSite, resolveNodeId, toClashLine } from './rules';

const site = (id: string): Site => {
  const found = SITES.find((s) => s.id === id);
  if (!found) throw new Error(`unknown site ${id}`);
  return found;
};

describe('normalizeHost', () => {
  it('strips scheme, port, path and case', () => {
    expect(normalizeHost('  https://Maps.Google.com:443/x?y ')).toBe('maps.google.com');
    expect(normalizeHost('arxiv.org/abs/1234')).toBe('arxiv.org');
    expect(normalizeHost('')).toBe('');
  });
});

describe('hasDomainSuffix', () => {
  it('matches the domain itself and subdomains only', () => {
    expect(hasDomainSuffix('github.com', 'github.com')).toBe(true);
    expect(hasDomainSuffix('api.github.com', 'github.com')).toBe(true);
    expect(hasDomainSuffix('notgithub.com', 'github.com')).toBe(false);
  });
});

describe('matchRule (first match wins)', () => {
  const cases: Array<[string, string]> = [
    ['claude.ai', 'r1'],
    ['api.github.com', 'r2'],
    ['scholar.google.com', 'r3'],
    ['googlevideo.com', 'r3'], // keyword rule #3 is above GEOSITE youtube #4
    ['youtu.be', 'r4'],
    ['bilibili.com', 'r5'],
    ['www.gov.cn', 'r5'],
    ['arxiv.org', 'r6'],
  ];
  it.each(cases)('%s -> %s', (host, ruleId) => {
    expect(matchRule(BASE_RULES, host)?.rule.id).toBe(ruleId);
  });
});

describe('resolveNodeId', () => {
  const rule = BASE_RULES[0] as Rule;
  it('follows the rule in rule mode', () => {
    expect(resolveNodeId('rule', rule, 'hk')).toBe(rule.target);
  });
  it('uses the global node in global mode', () => {
    expect(resolveNodeId('global', rule, 'hk')).toBe('hk');
  });
  it('goes direct in direct mode', () => {
    expect(resolveNodeId('direct', rule, 'hk')).toBe(DIRECT_ID);
  });
});

describe('rerouteSite', () => {
  it('adds a DOMAIN-SUFFIX rule at the top', () => {
    const custom = rerouteSite([], BASE_RULES, site('youtube'), 'tokyo');
    expect(custom).toHaveLength(1);
    expect(custom[0]).toMatchObject({ type: 'DOMAIN-SUFFIX', value: 'youtube.com', target: 'tokyo', custom: true });
    expect(matchRule([...custom, ...BASE_RULES], 'youtube.com')?.rule.target).toBe('tokyo');
  });

  it('replaces an older custom rule for the same site', () => {
    const first = rerouteSite([], BASE_RULES, site('youtube'), 'tokyo');
    const second = rerouteSite(first, BASE_RULES, site('youtube'), 'hk');
    expect(second).toHaveLength(1);
    expect(second[0]?.target).toBe('hk');
  });

  it('removes the custom rule when the site goes back to its original cat', () => {
    const custom = rerouteSite([], BASE_RULES, site('youtube'), 'tokyo');
    expect(rerouteSite(custom, BASE_RULES, site('youtube'), 'us')).toEqual([]);
  });

  it('only affects the dragged site', () => {
    const custom = rerouteSite([], BASE_RULES, site('bilibili'), 'tokyo');
    const rules = [...custom, ...BASE_RULES];
    expect(matchRule(rules, 'bilibili.com')?.rule.target).toBe('tokyo');
    expect(matchRule(rules, 'zhihu.com')?.rule.target).toBe(DIRECT_ID);
  });
});

describe('toClashLine', () => {
  it('formats rules like a Clash config', () => {
    expect(toClashLine(BASE_RULES[1] as Rule, 'Tokyo 01')).toBe('DOMAIN-SUFFIX,github.com,Tokyo 01');
    expect(toClashLine(BASE_RULES[5] as Rule, 'Singapore 03')).toBe('MATCH,Singapore 03');
  });
});
