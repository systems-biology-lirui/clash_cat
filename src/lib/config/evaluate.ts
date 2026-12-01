import { GEOSITE } from '../../data/demo';
import { hasDomainSuffix } from '../rules';
import { readOptions, type ConfigModel, type ConfigRule } from './parse';

type Result = 'match' | 'likely' | 'unknown' | 'no';
type Condition = Pick<ConfigRule, 'type' | 'value' | 'options'>;

export interface DomainRoute {
  target: string | null;
  rule: ConfigRule | null;
  result: Result;
  earlier: ConfigRule[];
}

export function domainName(input: string): string {
  const text = input.trim();
  if (!text || /\s/.test(text)) return '';
  try {
    const url = new URL(text.includes('://') ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    const host = url.hostname.replace(/\.$/, '');
    return host.length <= 253 && /^[a-z\d.-]+$/i.test(host) && !/^\d+(\.\d+){3}$/.test(host) ? host : '';
  } catch {
    return '';
  }
}

/** Each logical operand is enclosed in parentheses, including nested logic. */
function operands(value: string): string[] {
  const text = value.trim();
  if (text[0] !== '(' || text.at(-1) !== ')') return [];
  const result: string[] = [];
  let depth = 0;
  let start = 0;
  let escaped = false;
  let charClass = false;
  for (let i = 1; i < text.length - 1; i++) {
    const char = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (depth === 0 && !/^[,\s(]$/.test(char ?? '')) return [];
    if (char === '\\') escaped = true;
    else if (char === '[') charClass = true;
    else if (char === ']') charClass = false;
    else if (!charClass && char === '(') {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (!charClass && char === ')') {
      if (--depth < 0) return [];
      if (depth === 0) result.push(text.slice(start, i));
    }
  }
  return depth === 0 ? result : [];
}

export function domainEvaluator(config: ConfigModel) {
  const behavior = new Map(config.ruleProviders.map((item) => [item.name, item.behavior.toLowerCase()]));
  const geosite: Record<string, string[]> = {
    ...GEOSITE,
    netflix: ['netflix.com', 'nflxvideo.net', 'nflximg.net'],
  };

  function evaluate(rule: Condition, host: string, depth = 0): Result {
    const { type, options } = rule;
    const value = rule.value.toLowerCase();
    if (type === 'MATCH' || type === 'FINAL') return 'match';
    if (type === 'DOMAIN') return host === value ? 'match' : 'no';
    if (type === 'DOMAIN-SUFFIX') return hasDomainSuffix(host, value.replace(/^\./, '')) ? 'match' : 'no';
    if (type === 'DOMAIN-KEYWORD') return value && host.includes(value) ? 'match' : 'no';
    if (type === 'DOMAIN-REGEX') {
      const flags = rule.value.match(/^\(\?([ims]+)\)/);
      try {
        return new RegExp(flags ? rule.value.slice(flags[0].length) : rule.value, flags?.[1]).test(host) ? 'match' : 'no';
      } catch {
        return 'unknown';
      }
    }
    if (type === 'NETWORK') return value === 'tcp' ? 'match' : 'no';
    if (type === 'DST-PORT') {
      const includes443 = value.split('/').some((port) => {
        const [first, last = first] = port.split('-').map(Number);
        return first !== undefined && last !== undefined && first <= 443 && last >= 443;
      });
      return includes443 ? 'match' : 'no';
    }
    if (type === 'GEOSITE') {
      const domains = Object.hasOwn(geosite, value) ? geosite[value] : [];
      return domains?.some((domain) => hasDomainSuffix(host, domain)) || (value === 'cn' && host.endsWith('.cn'))
        ? 'likely' : 'unknown';
    }
    if (type === 'RULE-SET') {
      return behavior.get(rule.value) === 'ipcidr' && options.includes('no-resolve') ? 'no' : 'unknown';
    }
    if (type.startsWith('SRC-') || type.startsWith('PROCESS-') || options.includes('src') || type === 'SUB-RULE') return 'unknown';
    if (type === 'GEOIP' || type.startsWith('IP-')) return options.includes('no-resolve') ? 'no' : 'unknown';
    if (type !== 'AND' && type !== 'OR' && type !== 'NOT') return 'no';
    if (depth >= 24) return 'unknown';

    const parts = operands(rule.value);
    if (!parts.length || (type === 'NOT' && parts.length !== 1)) return 'unknown';
    const results = parts.map((part) => {
      const fields = part.split(',');
      const type = fields.shift()?.trim().toUpperCase() ?? '';
      const options = readOptions(fields, 1);
      return evaluate({ type, value: fields.join(',').trim(), options }, host, depth + 1);
    });
    if (type === 'NOT') return results[0] === 'match' ? 'no' : results[0] === 'no' ? 'match' : 'unknown';
    if (type === 'AND') {
      if (results.includes('no')) return 'no';
      if (results.includes('unknown')) return 'unknown';
      return results.includes('likely') ? 'likely' : 'match';
    }
    if (results.includes('match')) return 'match';
    if (results.includes('likely')) return 'likely';
    return results.includes('unknown') ? 'unknown' : 'no';
  }

  function route(host: string): DomainRoute {
    if (config.mode === 'direct') return { target: 'DIRECT', rule: null, result: 'match', earlier: [] };
    if (config.mode === 'global') return { target: 'GLOBAL', rule: null, result: 'match', earlier: [] };
    const earlier: ConfigRule[] = [];
    for (const rule of config.rules) {
      if (rule.target === 'PASS' || rule.target === 'PASS-RULE') continue;
      const result = evaluate(rule, host);
      if (result === 'unknown') earlier.push(rule);
      if ((result === 'match' || result === 'likely') && rule.target) return { target: rule.target, rule, result, earlier };
    }
    return { target: null, rule: null, result: earlier.length ? 'unknown' : 'no', earlier };
  }
  return { evaluate, route };
}
