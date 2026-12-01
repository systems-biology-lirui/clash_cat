import { describe, expect, it } from 'vitest';
import { BASE_RULES, DIRECT_ID, GLOBAL_POLICY_ID, SITES } from '../data/demo';
import type { Rule, Site } from '../types';
import {
  hasDomainSuffix,
  matchRule,
  normalizeHost,
  orderedRules,
  rerouteSite,
  resolvePolicy,
  shortRuleValue,
  toClashLine,
} from './rules';

const site = (id: string): Site => {
  const found = SITES.find((s) => s.id === id);
  if (!found) throw new Error(`unknown site ${id}`);
  return found;
};
const rule = (id: string): Rule => {
  const found = BASE_RULES.find((r) => r.id === id);
  if (!found) throw new Error(`unknown rule ${id}`);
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
    ['huggingface.co', 'r2'],
    ['api.github.com', 'r3'],
    ['scholar.google.com', 'r4'],
    ['googlevideo.com', 'r4'], // keyword rule #4 sits above GEOSITE youtube #5
    ['youtube.com', 'r5'],
    ['youtu.be', 'r5'],
    ['open.spotify.com', 'r6'],
    ['bilibili.com', 'r7'],
    ['www.gov.cn', 'r7'],
    ['arxiv.org', 'r8'],
  ];
  it.each(cases)('%s -> %s', (host, ruleId) => {
    expect(matchRule(BASE_RULES, host)?.rule.id).toBe(ruleId);
  });

  it('returns null when no rule matches', () => {
    expect(matchRule([rule('r1')], 'arxiv.org')).toBeNull();
  });
});

describe('resolvePolicy', () => {
  it('follows the rule in rule mode', () => {
    expect(resolvePolicy('rule', rule('r5'))).toBe('stream');
  });
  it('sends everything to the global group in global mode', () => {
    expect(resolvePolicy('global', rule('r5'))).toBe(GLOBAL_POLICY_ID);
  });
  it('goes direct in direct mode, and when nothing matched', () => {
    expect(resolvePolicy('direct', rule('r5'))).toBe(DIRECT_ID);
    expect(resolvePolicy('rule', null)).toBe(DIRECT_ID);
  });
});

describe('rerouteSite', () => {
  it('adds a DOMAIN-SUFFIX rule at the top', () => {
    const custom = rerouteSite([], BASE_RULES, site('youtube'), 'ai');
    expect(custom).toHaveLength(1);
    expect(custom[0]).toMatchObject({ type: 'DOMAIN-SUFFIX', value: 'youtube.com', target: 'ai', custom: true });
    expect(matchRule(orderedRules(custom, BASE_RULES), 'youtube.com')?.rule.target).toBe('ai');
  });

  it('replaces an older custom rule for the same site', () => {
    const first = rerouteSite([], BASE_RULES, site('youtube'), 'ai');
    const second = rerouteSite(first, BASE_RULES, site('youtube'), 'proxy');
    expect(second).toHaveLength(1);
    expect(second[0]?.target).toBe('proxy');
  });

  it('removes the custom rule when the site goes back to where its rules send it', () => {
    const custom = rerouteSite([], BASE_RULES, site('youtube'), 'ai');
    expect(rerouteSite(custom, BASE_RULES, site('youtube'), 'stream')).toEqual([]);
  });

  it('only affects the dragged site', () => {
    const custom = rerouteSite([], BASE_RULES, site('bilibili'), 'proxy');
    const rules = orderedRules(custom, BASE_RULES);
    expect(matchRule(rules, 'bilibili.com')?.rule.target).toBe('proxy');
    expect(matchRule(rules, 'zhihu.com')?.rule.target).toBe(DIRECT_ID);
  });
});

describe('shortRuleValue', () => {
  it('gives gates a short label', () => {
    expect(shortRuleValue(rule('r1'))).toBe('claude.ai');
    expect(shortRuleValue(rule('r2'))).toBe('*huggingface*');
    expect(shortRuleValue(rule('r7'))).toBe('geosite:cn');
    expect(shortRuleValue(rule('r8'))).toBe('the rest');
  });
});

describe('toClashLine', () => {
  it('formats rules like a Clash config', () => {
    expect(toClashLine(rule('r3'), 'Proxy')).toBe('DOMAIN-SUFFIX,github.com,Proxy');
    expect(toClashLine(rule('r8'), 'Proxy')).toBe('MATCH,Proxy');
  });
});
