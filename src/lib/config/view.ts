import { DIRECT_ID } from '../../data/demo';
import { FURS } from '../../theme';
import type { Fur, PolicyId, ProxyGroup, ProxyNode, Rule, SiteKind } from '../../types';
import type { ConfigRimItem, GateView, PolicyView, RoutingView, SiteRoute } from '../derive';
import { CONFIG_MAP, configPolicyLayout, gateCenters, MAP } from '../geometry';
import { layoutPills } from '../pills';
import { domainEvaluator, type DomainRoute } from './evaluate';
import { type ConfigModel, type ConfigRule } from './parse';

const samples: [string, SiteKind][] = [
  ['claude.ai', 'ai'], ['chatgpt.com', 'ai'], ['github.com', 'code'], ['google.com', 'code'],
  ['youtube.com', 'video'], ['netflix.com', 'video'], ['bilibili.com', 'video'],
  ['taobao.com', 'shop'], ['apple.com', 'shop'], ['arxiv.org', 'paper'],
];
const autoTypes = ['url-test', 'fallback', 'load-balance'];
const isAutoGroup = (type: string) => autoTypes.includes(type);
const coats = (Object.keys(FURS) as Fur[]).filter((fur) => fur !== 'white' && fur !== 'lilac');
export const UNKNOWN = 'No known target';
const unknownId = 'config-unknown';
const bypassId = 'config-global';
export const policyId = (name: string) => name === 'DIRECT' ? DIRECT_ID : `group:${name}`;
export const nodeId = (name: string) => name === 'DIRECT' ? DIRECT_ID : `node:${name}`;
const ruleTarget = (rule: ConfigRule) => rule.type === 'SUB-RULE' ? `sub:${rule.target}` : policyId(rule.target);
const pass = (target: string) => target === 'PASS' || target === 'PASS-RULE';
const reject = (target: string) => target === 'REJECT' || target === 'REJECT-DROP';

export function configIndex(config: ConfigModel, live = false) {
  const groups = new Map(config.groups.map((group) => [group.name, group]));
  const nodes = new Map(config.nodes.map((node, i) => [node.name, { ...node, fur: coats[i % coats.length] ?? 'grey' }]));
  const providers = config.providers.map((provider) => provider.name);
  const targetCounts = new Map<string, number>();
  for (const rule of config.rules) {
    if (rule.target && rule.type !== 'SUB-RULE') targetCounts.set(rule.target, (targetCounts.get(rule.target) ?? 0) + 1);
  }
  return { groups, nodes, providers, targetCounts, live };
}

type ConfigIndex = ReturnType<typeof configIndex>;

export function configuredPick(name: string, index: ConfigIndex) {
  const chain: string[] = [];
  const seen = new Set<string>();
  let auto = false;
  while (name) {
    if (seen.has(name)) return { chain, leaf: null, auto, loop: true };
    seen.add(name);
    chain.push(name);
    if (index.nodes.has(name) || name === 'DIRECT' || reject(name)) return { chain, leaf: name, auto };
    const group = index.groups.get(name);
    if (!group || group.type === 'relay') break;
    auto ||= isAutoGroup(group.type);
    const useDefault = (index.live || group.type === 'select') && group.members.includes(group.defaultMember);
    name = (useDefault ? group.defaultMember : group.members[0]) ?? '';
  }
  return { chain, leaf: null, auto };
}

export function configChainLabel(chain: string[], index: ConfigIndex) {
  return chain.map((name) => {
    const group = index.groups.get(name);
    if (!group) return name;
    const tag = isAutoGroup(group.type) ? 'auto' : group.type === 'select' ? 'default' : group.type;
    return tag ? `${name} (${tag})` : name;
  }).join(' → ');
}

export function configBlocks(rules: ConfigRule[]) {
  const blocks: { id: string; target: string; key: PolicyId; rules: ConfigRule[] }[] = [];
  for (const rule of rules) {
    const key = ruleTarget(rule);
    const last = blocks.at(-1);
    if (last?.key === key) last.rules.push(rule);
    else blocks.push({ id: `block:${rule.num}`, target: rule.target, key, rules: [rule] });
  }
  return blocks;
}

const shortTypes = new Map([
  ['DOMAIN-SUFFIX', 'suffix'], ['DOMAIN-KEYWORD', 'keyword'], ['DOMAIN-REGEX', 'regex'],
  ['IP-CIDR', 'ip'], ['IP-CIDR6', 'ip'], ['IP-SUFFIX', 'ip'], ['IP-ASN', 'ip'],
  ['PROCESS-NAME', 'process'], ['PROCESS-PATH', 'process'],
]);

function gateLabel(rules: ConfigRule[]) {
  const counts = new Map<string, number>();
  for (const { type } of rules) counts.set(type, (counts.get(type) ?? 0) + 1);
  const [type, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const first = rules.find((rule) => rule.type === type);
  if (type === 'MATCH' || type === 'FINAL') return 'the rest';
  if (count === 1 && (type === 'GEOSITE' || type === 'GEOIP')) return `${type.toLowerCase()}:${first?.value ?? ''}`;
  if (count === 1 && type === 'RULE-SET') return first?.value || 'rule-set';
  const canonical = type.replace(/([a-z])([A-Z])/g, '$1-$2').toUpperCase();
  const label = shortTypes.get(canonical) ?? type.toLowerCase();
  return count > 1 ? `${label} ×${count}` : label;
}

function mapNode(name: string, index: ConfigIndex): ProxyNode {
  const node = index.nodes.get(name);
  const fur = name === 'DIRECT' ? 'white' : node?.fur ?? 'grey';
  // Only the demo reads this field. The file contains no measurement.
  return { id: nodeId(name), name, breed: node?.type ?? '', fur, latencyMs: Number.NaN };
}

function mapRim(name: string, index: ConfigIndex): ConfigRimItem[] {
  const group = index.groups.get(name);
  if (!group) return [];
  const items: ConfigRimItem[] = group.members.map((member) => {
    if (!index.groups.has(member)) return { id: nodeId(member), label: member, kind: 'node', fur: mapNode(member, index).fur };
    const pick = configuredPick(member, index);
    const fur = pick.leaf && !reject(pick.leaf) ? mapNode(pick.leaf, index).fur : undefined;
    return { id: policyId(member), label: member, kind: 'group', fur, auto: pick.auto };
  });
  const providers = new Set([...group.providers, ...(group.includeProviders ? index.providers : [])]);
  for (const provider of providers) {
    items.push({ id: `provider:${provider}`, label: provider, kind: 'provider' });
  }
  if (group.includeProviders && !providers.size) items.push({ id: 'provider:all', label: 'Providers', kind: 'provider' });
  if (group.includeProxies) items.push({ id: 'auto:proxies', label: 'Auto proxies', kind: 'auto' });
  if (items.length <= CONFIG_MAP.maxMembers) return items;
  const shown = CONFIG_MAP.maxMembers - 1;
  return [...items.slice(0, shown), { id: 'more', label: `+${items.length - shown}`, kind: 'more' }];
}

interface ReplaySite {
  id: string;
  label: string;
  outcome: DomainRoute;
  total: number;
  watched?: boolean;
  displayLabel?: string;
  kind?: SiteKind;
  failed?: boolean;
}

export function configView(config: ConfigModel, options: {
  hosts: string[];
  expanded: PolicyId | null;
  reveal?: string;
  replaySites?: ReplaySite[];
  live?: boolean;
  dialers?: Set<string>;
}) {
  const index = configIndex(config, options.live);
  const replay = options.replaySites;
  const replayById = new Map(replay?.map((site) => [site.id, site]));
  const trafficByRule = new Map<number, number>();
  for (const site of replay ?? []) {
    const num = site.outcome.rule?.num;
    if (num !== undefined) trafficByRule.set(num, (trafficByRule.get(num) ?? 0) + site.total);
  }
  const blocks = configBlocks(config.rules).filter((block) => !replay || block.rules.some((rule) => trafficByRule.has(rule.num)));
  const traffic = (block: typeof blocks[number]) => block.rules.reduce((total, rule) => total + (trafficByRule.get(rule.num) ?? 0), 0);
  const limit = options.live ? CONFIG_MAP.liveGates : CONFIG_MAP.maxGates;
  const ranked = replay ? [...blocks].sort((a, b) => traffic(b) - traffic(a)) : blocks;
  // Keep the unknown gate distinct even when its last connection is idle.
  if (options.live) ranked.sort((a, b) => Number(b.rules[0]?.type === 'UNREPORTED') - Number(a.rules[0]?.type === 'UNREPORTED'));
  const kept = new Set(ranked.slice(0, blocks.length > limit ? limit - 1 : limit));
  const overflow = blocks.filter((block) => !kept.has(block));
  const visible = blocks.filter((block) => kept.has(block));
  const gateSources = visible.map((block) => ({ ...block, extra: false }));
  if (overflow.length) {
    gateSources.push({
      id: 'overflow', target: '', key: '', rules: overflow.flatMap((block) => block.rules), extra: true,
    });
  }
  const blockByRule = new Map(gateSources.flatMap((block) => block.rules.map((rule) => [rule.num, block.id] as const)));

  const evaluator = domainEvaluator(config);
  const hosts = replay ? new Map(replay.map(({ id, kind }) => [id, kind ?? 'code']))
    : new Map([...samples, ...options.hosts.map((host) => [host, 'code'] as const)]);
  const outcomes = new Map([...hosts.keys()].map((host) => [host, replayById.get(host)?.outcome ?? evaluator.route(host)]));
  const replayTargets = new Set([...outcomes.values()].map((outcome) => outcome.target));
  for (const name of options.dialers ?? []) replayTargets.add(name);
  const direct = config.mode === 'direct';
  const global = config.mode === 'global';
  const declarations = new Map<PolicyId, { id: PolicyId; name: string; basket: boolean; sub: boolean }>();
  for (const rule of config.rules) {
    if (direct || global || pass(rule.target) || !rule.target || (replay && !replayTargets.has(rule.target))) continue;
    const id = ruleTarget(rule);
    const sub = rule.type === 'SUB-RULE';
    declarations.set(id, { id, name: rule.target, basket: !sub && index.groups.has(rule.target), sub });
  }
  if (options.live) for (const key of [...replayTargets].sort()) {
    if (!key || declarations.has(policyId(key))) continue;
    declarations.set(policyId(key), { id: policyId(key), name: key, basket: index.groups.has(key), sub: false });
  }
  if (direct) declarations.set(DIRECT_ID, { id: DIRECT_ID, name: 'DIRECT', basket: false, sub: false });
  if (global) declarations.set(bypassId, { id: bypassId, name: 'GLOBAL', basket: true, sub: false });
  if ([...outcomes.values()].some((route) => !route.target)) {
    declarations.set(unknownId, { id: unknownId, name: UNKNOWN, basket: false, sub: false });
  }
  const layout = configPolicyLayout([...declarations.values()], options.live);
  const policies: PolicyView[] = [...declarations.values()].map(({ id, name, basket, sub }) => {
    const group = basket ? index.groups.get(name) : undefined;
    const pick = sub || global ? null : configuredPick(name, index);
    const auto = pick?.auto ?? false;
    const leaf = pick?.leaf;
    const node = mapNode(leaf ?? name, index);
    const kind = id === unknownId ? 'hidden' : leaf && reject(leaf) ? 'flap' : leaf ? 'cat' : 'unknown';
    const count = index.targetCounts.get(name) ?? 0;
    const liveTag = group?.type === 'select' ? 'manual' : group?.type ?? '';
    const tag = group && !global ? (options.live ? liveTag : auto ? 'auto' : 'default') : '';
    const meta: ProxyGroup | null = basket ? { id, name, members: [] } : null;
    return {
      id, name, node, group: meta, y: layout.anchor[id] ?? MAP.centerY,
      basketTop: layout.basketTop[id] ?? null, kbps: 0, routes: [],
      config: {
        kind, tag, auto, rim: global ? [] : mapRim(name, index), height: layout.basketHeight,
        catSize: basket && layout.basketHeight === CONFIG_MAP.compactHeight ? CONFIG_MAP.compactCat : MAP.catSize,
        label: global || options.live ? name : `${name} · ${count} ${count === 1 ? 'rule' : 'rules'}`,
        count: global ? null : count,
      },
    };
  });
  const policyById = Object.fromEntries(policies.map((policy) => [policy.id, policy]));
  // The shared map uses these IDs and targets. ConfigRule remains the evaluator's source.
  const gateRules = new Map(gateSources.map((block): [string, Rule] => [
    block.id, { id: block.id, type: 'MATCH', value: '', target: block.key },
  ]));

  const routes: SiteRoute[] = [];
  for (const [id, kind] of hosts) {
    const outcome = outcomes.get(id);
    const site = replayById.get(id);
    const host = site?.label ?? id;
    if (!outcome) continue;
    const targetId = global ? bypassId : outcome.target ? policyId(outcome.target) : unknownId;
    const policy = policyById[targetId];
    if (!policy) continue;
    const block = outcome.rule && blockByRule.get(outcome.rule.num);
    const rule = block ? gateRules.get(block) : undefined;
    const firstRules = outcome.earlier.slice(0, 3).map((rule) =>
      `rule ${rule.num}${rule.type === 'RULE-SET' ? ' (rule set not loaded)' : ''}`,
    );
    if (outcome.earlier.length > firstRules.length) firstRules.push(`${outcome.earlier.length - firstRules.length} more`);
    const routeLabel = outcome.target
      ? `${host} ${outcome.result === 'likely' ? 'likely routes' : 'routes'} to ${outcome.target}${outcome.rule && outcome.rule.type !== 'UNREPORTED' ? ` by rule ${outcome.rule.num}` : ''}.`
      : `${host} has no known route.`;
    const route: SiteRoute = {
      site: { id, host, kind, baseKBps: site?.total ?? 0 }, index: routes.length,
      match: rule && outcome.rule ? { rule, index: outcome.rule.num - 1 } : null,
      policy: targetId, node: policy.node, kbps: 0, width: outcome.target ? CONFIG_MAP.band : 0,
      watched: site?.watched,
      displayLabel: site?.displayLabel,
      failed: site?.failed,
      configMark: [outcome.result === 'likely' && '≈', (outcome.earlier.length || !outcome.target) && '?'].filter(Boolean).join(' '),
      configLabel: firstRules.length ? `${routeLabel} Could be caught earlier by ${firstRules.join(', ')}.` : routeLabel,
    };
    routes.push(route);
    policy.routes.push(route);
  }
  if (replay) for (const policy of policies) {
    policy.routes.sort((a, b) => {
      const priority = Number(!!(b.watched || b.failed)) - Number(!!(a.watched || a.failed));
      if (priority) return priority;
      if (!options.live) return b.site.baseKBps - a.site.baseKBps;
      return Number(a.site.kind === 'web') - Number(b.site.kind === 'web') || a.site.id.localeCompare(b.site.id);
    });
  }
  const revealed = routes.find((route) => route.site.id === options.reveal)?.policy;
  const { height, gap } = CONFIG_MAP.gate;
  const baseHeight = Math.max(layout.baseHeight, gateSources.length * (height + gap) + 16);
  const { items, mapHeight } = layoutPills(policies, {
    expanded: revealed ?? options.expanded, baseHeight, staticWidth: CONFIG_MAP.band,
    spacing: options.live ? CONFIG_MAP.liveSiteSpacing : MAP.siteSpacing,
  });
  for (const item of items) {
    if (item.kind === 'bundle' && item.hidden.every((route) => route.width === 0)) item.width = 0;
  }
  const centers = gateCenters(gateSources.length, mapHeight, CONFIG_MAP.gate);
  const gates: GateView[] = gateSources.flatMap((block, i) => {
    const rule = gateRules.get(block.id);
    const first = block.rules[0];
    const last = block.rules.at(-1);
    if (!rule || !first || !last) return [];
    const gRoutes = routes.filter((route) => route.match?.rule.id === block.id);
    const targets = block.extra ? [...new Set(gRoutes.map((route) => route.policy))] : [block.key];
    const missing = first.type === 'UNREPORTED';
    let range = missing ? '?' : first.num === last.num ? `#${first.num}` : `#${first.num}–${last.num}`;
    let label = missing ? 'Rule unknown' : pass(block.target) ? 'pass' : gateLabel(block.rules);
    if (block.extra) {
      if (options.live) range = `+${overflow.length}`;
      label = options.live ? 'Rule blocks' : `+${overflow.length} ${replay ? 'quiet rules' : 'more'}`;
    }
    return [{
      rule, index: first.num - 1, y: centers[i] ?? MAP.centerY, height,
      width: CONFIG_MAP.band, routes: gRoutes, yFan: MAP.centerY, yIn: policyById[block.key]?.y ?? MAP.centerY,
      config: { num: range, label, title: `${range} · ${label}${block.target ? ` → ${block.target}` : ''}`, type: first.type, targets },
    }];
  });
  const view: RoutingView = {
    rules: [...gateRules.values()], routes, policies, policyById, gates, items, layout, mapHeight,
    routeBySite: Object.fromEntries(routes.map((route) => [route.site.id, route])),
    loads: [], loadById: {}, ruleHits: {}, totalKBps: 0,
    totalWidth: CONFIG_MAP.band, bypass: direct || global ? policyById[global ? bypassId : DIRECT_ID] ?? null : null,
  };
  return { view, outcomes, index, blockByRule, gateSources, overview: [...index.targetCounts] };
}
