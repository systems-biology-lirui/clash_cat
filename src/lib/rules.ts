import { DIRECT_ID, GEOSITE, GLOBAL_POLICY_ID } from '../data/demo';
import type { Mode, PolicyId, Rule, Site } from '../types';

/**
 * Clash-style rule matching, kept pure so it is easy to test.
 * Semantics: rules are checked from top to bottom and the first match wins.
 */

export interface RuleMatch {
  rule: Rule;
  /** 0-based position in the rule list. Show `index + 1` to users. */
  index: number;
}

/** Turns "https://Maps.Google.com:443/x?y" into "maps.google.com". */
export function normalizeHost(input: string): string {
  const withoutScheme = input.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  return withoutScheme.split(/[/?#:]/)[0] ?? '';
}

/** True when `host` is `domain` or a subdomain of it. */
export function hasDomainSuffix(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

export function ruleMatches(rule: Rule, host: string, geosite: Record<string, string[]> = GEOSITE): boolean {
  switch (rule.type) {
    case 'DOMAIN-SUFFIX':
      return hasDomainSuffix(host, rule.value);
    case 'DOMAIN-KEYWORD':
      return rule.value !== '' && host.includes(rule.value);
    case 'GEOSITE': {
      const list = geosite[rule.value] ?? [];
      if (list.some((domain) => hasDomainSuffix(host, domain))) return true;
      return rule.value === 'cn' && host.endsWith('.cn');
    }
    case 'MATCH':
      return true;
  }
}

/** First rule that matches `host`, or null when nothing matches (no MATCH rule). */
export function matchRule(rules: Rule[], host: string): RuleMatch | null {
  for (let index = 0; index < rules.length; index++) {
    const rule = rules[index];
    if (rule && ruleMatches(rule, host)) return { rule, index };
  }
  return null;
}

/** Custom rules always sit above the base rules, so they win. */
export function orderedRules(customRules: Rule[], baseRules: Rule[]): Rule[] {
  return [...customRules, ...baseRules];
}

/**
 * Which policy a request goes to, given the proxy mode and the matched rule.
 * Global mode sends everything to the global group, Direct mode to DIRECT.
 */
export function resolvePolicy(mode: Mode, rule: Rule | null, globalPolicy: PolicyId = GLOBAL_POLICY_ID): PolicyId {
  if (mode === 'global') return globalPolicy;
  if (mode === 'direct') return DIRECT_ID;
  return rule ? rule.target : DIRECT_ID;
}

/**
 * Returns the new custom-rule list after the user drags `site` onto `policy`
 * (a basket or the DIRECT cat).
 *
 * - Any older custom rule for this site is replaced.
 * - A new `DOMAIN-SUFFIX,<host>` rule is put at the very top, so it wins.
 * - If the remaining rules already send the site to `policy`, no rule is added
 *   (dragging a site back to where its rules send it removes its custom rule).
 */
export function rerouteSite(customRules: Rule[], baseRules: Rule[], site: Site, policy: PolicyId): Rule[] {
  const others = customRules.filter((rule) => rule.siteId !== site.id);
  const current = matchRule(orderedRules(others, baseRules), site.host);
  if ((current?.rule.target ?? DIRECT_ID) === policy) return others;
  const rule: Rule = {
    id: `custom-${site.id}`,
    type: 'DOMAIN-SUFFIX',
    value: site.host,
    target: policy,
    custom: true,
    siteId: site.id,
  };
  return [rule, ...others];
}

/** Short text for a rule gate on the map: `claude.ai`, `*google*`, `geosite:cn`, `the rest`. */
export function shortRuleValue(rule: Rule): string {
  switch (rule.type) {
    case 'MATCH':
      return 'the rest';
    case 'DOMAIN-KEYWORD':
      return `*${rule.value}*`;
    case 'GEOSITE':
      return `geosite:${rule.value}`;
    default:
      return rule.value;
  }
}

/** One rule as a Clash config line, e.g. "DOMAIN-SUFFIX,github.com,Proxy". */
export function toClashLine(rule: Rule, policyName: string): string {
  return rule.type === 'MATCH' ? `MATCH,${policyName}` : `${rule.type},${rule.value},${policyName}`;
}
