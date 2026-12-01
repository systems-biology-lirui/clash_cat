import { isMap, parseDocument } from 'yaml';

export interface ConfigNode {
  name: string;
  type: string;
  via: string;
}

export interface ConfigGroup {
  name: string;
  type: string;
  members: string[];
  providers: string[];
  includeProxies: boolean;
  includeProviders: boolean;
  filter: string;
  excludeFilter: string;
  defaultMember: string;
}

export interface ConfigRule {
  num: number;
  type: string;
  value: string;
  target: string;
  options: string[];
}

interface ConfigProvider {
  name: string;
  behavior: string;
}

export interface ConfigModel {
  mode: string;
  nodes: ConfigNode[];
  groups: ConfigGroup[];
  rules: ConfigRule[];
  providers: ConfigProvider[];
  ruleProviders: ConfigProvider[];
}

export const BUILTIN = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'PASS-RULE', 'COMPATIBLE', 'GLOBAL'];

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const str = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const names = (value: unknown) => [...new Set(list(value).map(str).filter(Boolean))];
const providers = (value: unknown): ConfigProvider[] => Object.entries(record(value)).map(([name, item]) => ({
  name, behavior: str(record(item).behavior),
}));

export function readOptions(fields: string[], min: number): string[] {
  const options: string[] = [];
  while (fields.length > min && ['no-resolve', 'src'].includes(fields.at(-1)?.trim().toLowerCase() ?? '')) {
    options.unshift(fields.pop()?.trim().toLowerCase() ?? '');
  }
  return options;
}

function readRule(text: string, num: number): ConfigRule {
  const fields = text.split(',');
  const type = fields.shift()?.trim().toUpperCase() ?? '';
  const min = type === 'MATCH' || type === 'FINAL' ? 1 : 2;
  const options = readOptions(fields, min);
  const target = fields.length >= min ? fields.pop()?.trim() ?? '' : '';
  return { num, type, value: fields.join(',').trim(), target, options };
}

export function parseConfig(text: string): ConfigModel {
  const doc = parseDocument(text, { merge: true, prettyErrors: false });
  if (doc.errors.length || !isMap(doc.contents)) throw new Error('Invalid YAML');

  const data = record(doc.toJS());
  const nodes = list(data.proxies).map(record).map((item) => ({
    name: str(item.name), type: str(item.type), via: str(item['dialer-proxy']),
  })).filter((item) => item.name);
  const groups = list(data['proxy-groups']).map(record).map((item) => ({
    name: str(item.name),
    type: str(item.type),
    members: names(item.proxies),
    providers: names(item.use),
    includeProxies: item['include-all'] === true || item['include-all-proxies'] === true,
    includeProviders: item['include-all'] === true || item['include-all-providers'] === true,
    filter: str(item.filter),
    excludeFilter: str(item['exclude-filter']),
    defaultMember: str(item['default-selected']),
  })).filter((item) => item.name);
  const rules = list(data.rules).flatMap((value, index) => {
    const text = str(value);
    return text ? [readRule(text, index + 1)] : [];
  });
  const proxyProviders = providers(data['proxy-providers']);
  const ruleProviders = providers(data['rule-providers']);
  if (!nodes.length && !groups.length && !rules.length && !proxyProviders.length && !ruleProviders.length) {
    throw new Error('No Clash config data');
  }
  return { mode: str(data.mode).toLowerCase() || 'rule', nodes, groups, rules, providers: proxyProviders, ruleProviders };
}
