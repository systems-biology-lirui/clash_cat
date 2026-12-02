import { shortNodeName, siteIdentity } from './presentation';
import { domainName } from '../config/evaluate';
import type { ConfigGroup, ConfigModel, ConfigRule } from '../config/parse';
import { buildFrame, dialerChain } from '../config/replay';
import { configIndex, configView, policyId } from '../config/view';
import type { PolicyId } from '../../types';
import { rankedBandWidths } from '../encodings';
import type { PillItem } from '../derive';

export interface CoreConnection {
  id: string;
  metadata?: { host?: string; destinationIP?: string; type?: string };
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

const typeKey = (type: string) => type.replace(/[^a-z0-9]/gi, '').toLowerCase();

export function pinHost(input: string) {
  const host = input.trim().toLowerCase();
  if (/^\d+(\.\d+){3}$/.test(host) && host.split('.').every(part => Number(part) <= 255)) return host;
  if (/^[a-f\d:]+$/.test(host) && host.includes(':')) {
    try { new URL(`http://[${host}]/`); return host; } catch { return ''; }
  }
  return watchedDomain(input);
}
const groupType = (type: string) => ({
  selector: 'select', urltest: 'url-test', fallback: 'fallback', loadbalance: 'load-balance', relay: 'relay',
})[typeKey(type)] ?? type.toLowerCase();

function group(name: string, proxy: Proxy, members: string[], selected: string): ConfigGroup {
  return { name, type: groupType(proxy.type), members, defaultMember: selected,
    providers: [], filter: '', excludeFilter: '', includeProxies: false, includeProviders: false };
}

export function connectionHost(entry: CoreConnection) {
  if (entry.metadata?.type?.toLowerCase() === 'inner') return undefined;
  return entry.metadata?.host?.toLowerCase().replace(/\.$/, '') || entry.metadata?.destinationIP;
}

interface LiveEntry {
  host: string;
  label: string;
  hosts: string[];
  target: string | null;
  rule: ConfigRule | null;
  reported: string;
  rate: number;
  active: boolean;
  failed: boolean;
  path: string[];
}

/** Rank what the user sees. Share a bundle's width across its actual upstream routes. */
function liveWidths(items: PillItem[], rates: Map<string, number>) {
  const groups = items.map(item => item.route ? [item.route] : item.hidden);
  const totals = groups.map(routes => routes.reduce((sum, route) => sum + (rates.get(route.site.id) ?? 0), 0));
  const widths = rankedBandWidths(totals);
  const bySite = new Map<string, number>();
  groups.forEach((routes, i) => {
    for (const { site } of routes) {
      const share = totals[i] > 0 ? (rates.get(site.id) ?? 0) / totals[i] : 0;
      bySite.set(site.id, widths[i] * share);
    }
  });
  return bySite;
}

/** mihomo appends policy selectors while unwinding the connection, so the leaf is first. */
export function liveMap(current: CoreSnapshot, previous: CoreSnapshot | null, watched: string[], expanded: PolicyId | null,
  retained: ReadonlyMap<string, CoreConnection> = new Map(),
  failedHosts: ReadonlySet<string> = new Set(),
  checkedHosts: Iterable<string> = []) {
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

  const activeHosts = new Set(current.connections.map(connectionHost));
  const keptHosts = new Set([...watched, ...failedHosts, ...checkedHosts]);
  const remembered = [...keptHosts].flatMap((host) => {
    const entry = retained.get(host);
    return entry && !activeHosts.has(host) ? [entry] : [];
  });
  const tracked = [...current.connections, ...remembered].filter(entry => connectionHost(entry));
  const active = new Set(current.connections);
  const lanes = new Map<string, Set<string>>();
  for (const entry of tracked) {
    const chain = entry.chains ?? [];
    const exit = chain[0];
    const outer = chain.at(-1);
    if (!exit || !outer) continue;
    const exits = lanes.get(outer) ?? new Set<string>();
    exits.add(exit);
    lanes.set(outer, exits);
  }
  // Include the configured entry even when it has no separate website connection.
  const hopsByExit = new Map<string, ReturnType<typeof dialerChain>>();
  const activeExits = new Set([...lanes.values()].flatMap(exits => [...exits]));
  for (const exit of activeExits) {
    const hops = dialerChain(exit, dialerConfig);
    hopsByExit.set(exit, hops);
    if (hops.some(hop => !hop.leaf)) continue;
    for (const hop of hops) {
      const exits = lanes.get(hop.name) ?? new Set<string>();
      exits.add(hop.leaf!);
      lanes.set(hop.name, exits);
    }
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
  const entries = new Map<string, LiveEntry>();
  const seen = new Set<string>();
  const favorites = new Set(watched);
  const unreported: ConfigRule = { num: config.rules.length + 1, type: 'UNREPORTED', value: '', target: '', options: [] };
  for (const entry of tracked) {
    const host = connectionHost(entry);
    if (!host) continue;
    const chain = entry.chains ?? [];
    const exit = chain[0] ?? '';
    const outer = chain.at(-1) ?? '';
    const target = aliases.get(outer)?.get(exit) ?? null;
    const rule = [...chain].reverse().map((name) => ruleIndex.get(ruleKey(name, entry.rule ?? '', entry.rulePayload ?? '')))
      .find((candidate) => candidate !== undefined) ?? null;
    const isActive = active.has(entry);
    const earlier = old.get(entry.id);
    const rate = isActive && previous && seconds > 0
      ? (Math.max(0, entry.download - (earlier?.download ?? 0)) + Math.max(0, entry.upload - (earlier?.upload ?? 0))) / (1024 * seconds)
      : 0;
    const reported = [entry.rule, entry.rulePayload].filter(Boolean).join(' · ');
    const display = siteIdentity(host);
    const separate = favorites.has(host) || failedHosts.has(host);
    const id = JSON.stringify([separate ? host : display.key, chain, rule?.num ?? reported, separate]);
    const item = entries.get(id);
    if (item) {
      item.rate += Number.isFinite(rate) ? rate : 0;
      if (!item.hosts.includes(host)) item.hosts.push(host);
    } else entries.set(id, { host, label: display.label, hosts: [host], target, rule, reported,
      rate: Number.isFinite(rate) ? rate : 0, active: isActive, failed: failedHosts.has(host), path: [...chain].reverse() });
    seen.add(host);
  }
  for (const host of keptHosts) if (!seen.has(host)) {
    entries.set(JSON.stringify([host]), { host, label: siteIdentity(host).label, hosts: [host], target: null, rule: null,
      reported: '', rate: 0, active: false, failed: failedHosts.has(host), path: [] });
  }

  if (current.mode.toLowerCase() === 'rule' && [...entries.values()].some((entry) => entry.target && !entry.rule)) {
    config.rules.push(unreported);
  }
  const via = new Map<PolicyId, PolicyId[]>();
  const dialers = new Set<string>();
  for (const names of aliases.values()) for (const [exit, lane] of names) {
    const hops = hopsByExit.get(exit) ?? dialerChain(exit, dialerConfig);
    if (!hops.length || hops.some(hop => !hop.leaf)) continue;
    const steps = hops.map(hop => aliases.get(hop.name)?.get(hop.leaf!));
    if (!steps.every((name): name is string => !!name)) continue;
    steps.forEach(name => dialers.add(name));
    via.set(policyId(lane), steps.reverse().map(policyId));
  }
  const data = configView(config, { hosts: [], expanded, live: true, dialers, replaySites: [...entries].map(([id, entry]) => ({
    id, label: entry.host, displayLabel: entry.label, kind: siteIdentity(entry.host).kind,
    watched: favorites.has(entry.host), failed: entry.failed, total: entry.rate,
    outcome: { target: entry.target, rule: entry.rule ?? (entry.target && config.rules.includes(unreported) ? unreported : null),
      result: entry.rule ? 'match' : 'unknown', earlier: [] },
  })) });
  const nodeLabels = new Map<string, string>();
  const labelUses = new Map<string, number>();
  for (const { name } of config.nodes) {
    const label = shortNodeName(name, `Node ${nodeLabels.size + 1}`);
    const used = labelUses.get(label) ?? 0;
    nodeLabels.set(name, used ? `${label} · ${used + 1}` : label);
    labelUses.set(label, used + 1);
  }
  const rates = new Map([...entries].map(([id, entry]) => [id, entry.rate]));
  const view = buildFrame({ ...data.view, via }, rates, liveWidths(data.view.items, rates));
  const chains = new Map(view.policies.map((policy) => [policy.id, dialerChain(policy.node.name, dialerConfig)]));
  const groupNames = new Map<PolicyId, string>();
  for (const [name, exits] of aliases) {
    if (!groups.has(name)) continue;
    const selector = current.proxies[name];
    for (const [exit, lane] of exits) {
      const id = policyId(lane);
      groupNames.set(id, name);
      const cfg = view.policyById[id]?.config;
      if (!cfg || selector.all?.length !== 2 || !selector.all.every(member => dialerConfig.nodes.has(member))) continue;
      cfg.tag = selector.now === exit ? 'Selected' : 'Observed';
      cfg.rim = cfg.rim.filter(item => item.label !== exit).map(item => {
        const via = dialerConfig.nodes.get(item.label)?.via;
        return { ...item, caption: selector.now === item.label ? 'Selected' : via ? `Via ${via}` : 'Single hop' };
      });
    }
  }
  return { ...data, view, chains, entries, nodeLabels, groupNames };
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
