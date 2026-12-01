import { isMap, parseDocument } from 'yaml';

interface Node {
  name: string;
  type: string;
}

interface Group extends Node {
  members: string[];
  providers: string[];
  includeProxies: boolean;
  includeProviders: boolean;
  defaultMember: string;
}

interface ConfigRule {
  num: number;
  type: string;
  value: string;
  target: string;
  options: string[];
}

export interface ClashConfig {
  mode: string;
  nodes: Node[];
  groups: Group[];
  rules: ConfigRule[];
  providers: string[];
}

export const BUILTIN_POLICIES = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'PASS-RULE', 'COMPATIBLE', 'GLOBAL'];

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const string = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const names = (value: unknown) => [...new Set(array(value).map(string).filter(Boolean))];

function readRule(text: string, num: number): ConfigRule {
  const fields = text.split(',');
  const type = fields.shift()?.trim() ?? '';
  const options: string[] = [];
  // The destination is at the end, after any commas in a regex or logical rule.
  const min = type === 'MATCH' || type === 'FINAL' ? 1 : 2;
  while (fields.length > min && ['no-resolve', 'src'].includes(fields[fields.length - 1]?.trim() ?? '')) {
    options.unshift(fields.pop()?.trim() ?? '');
  }
  const target = fields.length >= min ? fields.pop()?.trim() ?? '' : '';
  return { num, type, value: fields.join(',').trim(), target, options };
}

export function parseClashConfig(text: string): ClashConfig {
  const doc = parseDocument(text, { merge: true, prettyErrors: false });
  if (doc.errors.length || !isMap(doc.contents)) throw new Error('Invalid YAML');

  const data = record(doc.toJS());
  const nodes = array(data.proxies).map(record).map((item) => ({
    name: string(item.name),
    type: string(item.type),
  })).filter((item) => item.name);
  const groups = array(data['proxy-groups']).map(record).map((item) => ({
    name: string(item.name),
    type: string(item.type),
    members: names(item.proxies),
    providers: names(item.use),
    includeProxies: item['include-all'] === true || item['include-all-proxies'] === true,
    includeProviders: item['include-all'] === true || item['include-all-providers'] === true,
    defaultMember: string(item['default-selected']),
  })).filter((item) => item.name);
  const rules = array(data.rules).flatMap((value, index) => {
    const text = string(value);
    return text ? [readRule(text, index + 1)] : [];
  });
  const providers = Object.keys(record(data['proxy-providers']));

  if (nodes.length + groups.length + rules.length + providers.length === 0) {
    throw new Error('No Clash config data');
  }
  return { mode: string(data.mode), nodes, groups, rules, providers };
}
