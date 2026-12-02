import { domainName } from '../config/evaluate';
import type { ConfigGroup, ConfigModel, ConfigRule } from '../config/parse';
import { buildFrame, dialerChain } from '../config/replay';
import { configIndex, configView } from '../config/view';
import type { PolicyId } from '../../types';

export interface CoreConnection {
  id: string;
  metadata?: { host?: string; destinationIP?: string };
  chains?: string[];
  rule?: string;
  rulePayload?: string;
  upload: number;
  download: number;
}

interface Proxy {
  type: string;
  all?: string[];
  now?: string;
  'dialer-proxy'?: string;
}

interface Rule {
  type: string;
  payload?: string;
  proxy: string;
}

export interface CoreSnapshot {
  time: number;
  connections: CoreConnection[];
  proxies: Record<string, Proxy>;
  rules: Rule[];
  mode: string;
}

export type CheckStatus = 'reachable' | 'unreachable' | 'proxy-unavailable';

export function watchedDomain(input: string) {
  const host = domainName(input);
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(host) &&
    !/\.(?:localhost|local|internal|home|lan|arpa|onion)$/.test(host) ? host : '';
}

const typeKey = (type: string) => type.replace(/[^a-z]/gi, '').toLowerCase();
const groupType = (type: string) => ({
  selector: 'select', urltest: 'url-test', fallback: 'fallback', loadbalance: 'load-balance', relay: 'relay',
})[typeKey(type)] ?? type.toLowerCase();

function group(name: string, proxy: Proxy, members: string[], selected: string): ConfigGroup {
  return { name, type: groupType(proxy.type), members, defaultMember: selected,
    providers: [], filter: '', excludeFilter: '', includeProxies: false, includeProviders: false };
}

/** mihomo appends policy selectors while unwinding the connection, so the leaf is first. */
export function liveMap(current: CoreSnapshot, previous: CoreSnapshot | null, watched: string[], expanded: PolicyId | null) {
  const config: ConfigModel = {
    mode: 'rule', nodes: [], groups: [], rules: [], providers: [], ruleProviders: [],
  };
  for (const [name, proxy] of Object.entries(current.proxies)) {
    if (Array.isArray(proxy.all)) config.groups.push(group(name, proxy, [...proxy.all], proxy.now ?? ''));
    else config.nodes.push({ name, type: proxy.type, via: proxy['dialer-proxy'] ?? '' });
  }
  // Lane selections use the connections' observed exits. Dialers use the core's current
  // selector state, since the controller does not report an individual dialer's history.
  const dialerConfig = configIndex({ ...config, groups: config.groups.map((entry) => ({ ...entry })) }, true);
  const groups = new Map(config.groups.map((entry) => [entry.name, entry]));
  const nodes = new Set(config.nodes.map((entry) => entry.name));
  const ruleIndex = new Map<string, ConfigRule>();
  const ruleKey = (target: string, type: string, value: string) => JSON.stringify([target, typeKey(type), value]);
  current.rules.forEach((rule, i) => {
    const entry = { num: i + 1, type: rule.type, value: rule.payload ?? '', target: rule.proxy, options: [] };
    const key = ruleKey(entry.target, entry.type, entry.value);
    if (!ruleIndex.has(key)) ruleIndex.set(key, entry);
    config.rules.push(entry);
  });

  const lanes = new Map<string, Set<string>>();
  for (const entry of current.connections) {
    const chain = entry.chains ?? [];
    const exit = chain[0];
    const outer = chain.at(-1);
    if (!exit || !outer) continue;
    const exits = lanes.get(outer) ?? new Set<string>();
    exits.add(exit);
    lanes.set(outer, exits);
  }
  const aliases = new Map<string, Map<string, string>>();
  for (const [outer, exits] of lanes) {
    const original = groups.get(outer);
    const names = new Map<string, string>();
    aliases.set(outer, names);
    for (const exit of exits) {
      if (!nodes.has(exit) && !groups.has(exit) && exit !== 'DIRECT') {
        config.nodes.push({ name: exit, type: 'Unknown', via: '' });
        nodes.add(exit);
      }
      if (!original) {
        names.set(exit, exit);
        continue;
      }
      const label = exits.size === 1 ? outer : `${outer} · ${exit}`;
      const members = [...new Set([exit, ...original.members])];
      if (exits.size === 1) {
        original.members = members;
        original.defaultMember = exit;
      } else {
        config.groups.push({ ...original, name: label, members, defaultMember: exit });
      }
      names.set(exit, label);
    }
  }

  const old = new Map(previous?.connections.map((entry) => [entry.id, entry]));
  const seconds = previous ? (current.time - previous.time) / 1000 : 0;
  const entries = new Map<string, { host: string; target: string | null; rule: ConfigRule | null; rate: number; active: boolean; path: string[] }>();
  const seen = new Set<string>();
  for (const entry of current.connections) {
    const host = entry.metadata?.host?.toLowerCase() || entry.metadata?.destinationIP;
    if (!host) continue;
    const chain = entry.chains ?? [];
    const exit = chain[0] ?? '';
    const outer = chain.at(-1) ?? '';
    const target = aliases.get(outer)?.get(exit) ?? null;
    const rule = ruleIndex.get(ruleKey(outer, entry.rule ?? '', entry.rulePayload ?? '')) ?? null;
    const earlier = old.get(entry.id);
    const rate = previous && seconds > 0
      ? (Math.max(0, entry.download - (earlier?.download ?? 0)) + Math.max(0, entry.upload - (earlier?.upload ?? 0))) / (1024 * seconds)
      : 0;
    const id = JSON.stringify([host, target, rule?.num ?? null]);
    const item = entries.get(id);
    if (item) item.rate += Number.isFinite(rate) ? rate : 0;
    else entries.set(id, { host, target, rule, rate: Number.isFinite(rate) ? rate : 0, active: true, path: [...chain].reverse() });
    seen.add(host);
  }
  for (const host of watched) if (!seen.has(host)) {
    entries.set(JSON.stringify([host, null, null]), { host, target: null, rule: null, rate: 0, active: false, path: [] });
  }

  const favorites = new Set(watched);
  const data = configView(config, { hosts: [], expanded, live: true, replaySites: [...entries].map(([id, entry]) => ({
    id, label: entry.host, watched: favorites.has(entry.host), total: entry.rate,
    outcome: { target: entry.target, rule: entry.rule, result: entry.rule ? 'match' : 'unknown', earlier: [] },
  })) });
  const view = buildFrame(data.view, new Map([...entries].map(([id, entry]) => [id, entry.rate])));
  const chains = new Map(view.policies.map((policy) => [policy.id, dialerChain(policy.node.name, dialerConfig)]));
  return { ...data, view, chains, entries };
}

export async function localApi<T>(endpoint: string, signal?: AbortSignal): Promise<T> {
  if (typeof window === 'undefined' || window.location.hostname !== '127.0.0.1') {
    throw new Error('Open the local dashboard with npm run local.');
  }
  const response = await fetch(`/api/live/${endpoint}`, { headers: { 'X-Meow-Local': '1' }, signal, cache: 'no-store' });
  if (response.status === 401 || response.status === 403) throw new Error('Check the local controller secret.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Local controller unavailable. Check the dashboard and controller ports.');
  }
  return response.json() as Promise<T>;
}
