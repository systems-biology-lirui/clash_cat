import { bandWidth, courierCycle, ENCODING, formatRate, kittenSize } from '../encodings';
import { entryPolicy, frameTrip, MAP } from '../geometry';
import type { GateView, RoutingView, SiteRoute } from '../derive';
import type { Fur, PolicyId } from '../../types';
import { domainEvaluator, type DomainRoute } from './evaluate';
import type { ConfigModel } from './parse';
import type { Recording } from './recording';
import { configBlocks, configuredPick, configView } from './view';

export interface ReplayGroup {
  id: string;
  label: string;
  outcome: DomainRoute;
  hosts: { host: string; outcome: DomainRoute }[];
  total: number;
}

interface Bucket {
  hosts: Map<string, number>;
  groups: Map<string, number>;
  rules: Map<number, number>;
}

const multipart = new Set(['co.uk', 'org.uk', 'ac.uk', 'com.cn', 'com.hk', 'co.jp', 'com.au', 'co.nz', 'co.kr', 'com.br', 'github.io']);

export function registrableDomain(host: string) {
  const parts = host.split('.');
  return parts.slice(multipart.has(parts.slice(-2).join('.')) ? -3 : -2).join('.');
}

export function dialerChain(node: string, index: ReturnType<typeof configView>['index']) {
  const seen = new Set([node]);
  const hops: { name: string; kind: string; auto: boolean; fur?: Fur; leaf?: string }[] = [];
  let via = index.nodes.get(node)?.via;
  while (via) {
    const pick = configuredPick(via, index);
    const loop = pick.loop || pick.chain.some((part) => seen.has(part));
    const leaf = pick.leaf && index.nodes.get(pick.leaf);
    const kind = loop ? 'loop' : index.groups.get(via)?.type ?? (leaf ? leaf.type : index.providers.includes(via) ? 'provider' : 'unknown');
    const fur = loop ? undefined : pick.leaf === 'DIRECT' ? 'white' : leaf ? leaf.fur : undefined;
    hops.push({ name: via, kind, auto: pick.auto, fur, leaf: !loop && pick.leaf ? pick.leaf : undefined });
    if (loop || !leaf) break;
    for (const name of pick.chain) seen.add(name);
    via = leaf.via;
  }
  return hops;
}

function add<K>(map: Map<K, number>, key: K, amount: number) {
  map.set(key, (map.get(key) ?? 0) + amount);
}

export function prepareReplay(config: ConfigModel, recording: Recording) {
  const evaluator = domainEvaluator(config);
  const buckets = new Map<number, Bucket>();
  const routes = new Map<string, { group: ReplayGroup; rule?: number }>();
  const groupById = new Map<string, ReplayGroup>();
  const ruleBlocks = new Map(configBlocks(config.rules).flatMap((block) =>
    block.rules.map((rule) => [rule.num, block.id] as const)));
  let count = 1;
  for (const { t, host, down, up } of recording.samples) {
    let route = routes.get(host);
    if (!route) {
      const outcome = evaluator.route(host);
      const rule = outcome.rule?.num;
      const label = registrableDomain(host);
      const id = JSON.stringify([label, rule === undefined ? null : ruleBlocks.get(rule), outcome.target]);
      let group = groupById.get(id);
      if (!group) {
        group = { id, label, outcome, hosts: [], total: 0 };
        groupById.set(id, group);
      }
      group.hosts.push({ host, outcome });
      route = { group, rule };
      routes.set(host, route);
    }
    const i = t / recording.bucketSeconds;
    count = Math.max(count, i + 1);
    let bucket = buckets.get(i);
    if (!bucket) {
      bucket = { hosts: new Map(), groups: new Map(), rules: new Map() };
      buckets.set(i, bucket);
    }
    const kbps = (down + up) / 1024;
    add(bucket.hosts, host, kbps);
    add(bucket.groups, route.group.id, kbps);
    if (route.rule !== undefined) add(bucket.rules, route.rule, kbps);
    route.group.total += down + up;
  }
  const replaySites = [...groupById.values()];
  const frameSet = (expanded: PolicyId | null) => {
    const data = configView(config, { hosts: [], expanded, replaySites });
    const empty = buildFrame(data.view, new Map());
    const frames = new Map([...buckets].map(([i, bucket]) => [i, buildFrame(data.view, bucket.groups)]));
    return (i: number) => ({ ...data, view: frames.get(i) ?? empty });
  };
  const collapsed = frameSet(null);
  const index = collapsed(0).index;
  const chains = new Map(collapsed(0).view.policies.map((policy) => [policy.id, dialerChain(policy.node.name, index)]));
  return { buckets, groupById, count, bucketSeconds: recording.bucketSeconds, collapsed, frameSet, chains };
}

function widthOf(routes: SiteRoute[]) {
  return routes.reduce((total, route) => total + route.width, 0);
}

function stack<T extends { width: number }>(items: T[], y: number, place: (item: T, y: number) => void) {
  let edge = y - items.reduce((total, item) => total + item.width, 0) / 2;
  for (const item of items) {
    place(item, edge + item.width / 2);
    edge += item.width;
  }
}

export function buildFrame(base: RoutingView, rates: Map<string, number>, widths?: Map<string, number>): RoutingView {
  const routes = base.routes.map((route) => {
    const kbps = rates.get(route.site.id) ?? 0;
    return { ...route, kbps, width: widths?.get(route.site.id) ?? bandWidth(kbps) };
  });
  const routeBySite = Object.fromEntries(routes.map((route) => [route.site.id, route]));
  const current = (route: SiteRoute) => routeBySite[route.site.id];
  const sumRate = (routes: SiteRoute[]) => routes.reduce((total, route) => total + route.kbps, 0);
  const policies = base.policies.map((policy) => {
    const routes = policy.routes.map(current);
    return { ...policy, routes, kbps: sumRate(routes) };
  });
  const policyById = Object.fromEntries(policies.map((policy) => [policy.id, policy]));
  const items = base.items.map((item) => {
    const route = item.route && current(item.route);
    const hidden = item.hidden.map(current);
    return { ...item, route, hidden, kbps: route?.kbps ?? sumRate(hidden), width: route?.width ?? widthOf(hidden) };
  });
  const gates: GateView[] = base.gates.map((gate) => {
    const routes = gate.routes.map(current);
    const byTarget = new Map<PolicyId, number>();
    for (const route of routes) add(byTarget, route.policy, route.width);
    const branches = [...byTarget].map(([target, width]) => ({ target, width, y: entryPolicy(base, policyById[target]).y }));
    return { ...gate, routes, width: widthOf(routes), branches };
  });
  const byGate = new Map(gates.map((gate) => [gate.rule.id, gate]));
  stack(gates, MAP.centerY, (gate, y) => { gate.yFan = y; });
  for (const policy of policies) {
    const incoming = gates.flatMap((gate) => gate.branches?.filter(({ target, width }) =>
      entryPolicy(base, policyById[target]).id === policy.id && width > 0) ?? []);
    stack(incoming, policy.y, (branch, y) => { branch.y = y; });
  }
  for (const policy of policies) {
    const outgoing = items.filter((item) => item.policy === policy.id && item.width > 0);
    stack(outgoing, policy.y, (item, y) => { item.yOut = y; });
    for (const item of outgoing) {
      const first = item.route ?? item.hidden.find((route) => route.width > 0);
      const gate = first?.match ? byGate.get(first.match.rule.id) : undefined;
      const trip = frameTrip(base, item, gate);
      const cycle = courierCycle(trip.length, 60);
      item.courier = { path: trip.path, cycle, delay: ((first?.index ?? 0) * ENCODING.trip.phaseStepSec) % cycle,
        size: kittenSize(item.kbps), node: policy.node };
    }
  }
  const unassigned = policies.filter((policy) => !base.bypass && policy.routes.some((route) => !route.match))
    .map((policy) => ({ policy, width: widthOf(policy.routes.filter((route) => !route.match)) }));
  const links = new Map<string, NonNullable<RoutingView['links']>[number]>();
  for (const [exit, hops] of base.via ?? []) {
    const steps = [...hops, exit];
    for (let i = 1; i < steps.length; i++) {
      const from = steps[i - 1], to = steps[i];
      const key = JSON.stringify([from, to]);
      const link = links.get(key) ?? { from, to, exits: [], width: 0 };
      link.exits.push(exit);
      link.width += widthOf(policyById[exit].routes);
      links.set(key, link);
    }
  }
  return { ...base, links: [...links.values()], replay: true, unassigned, routes, routeBySite, policies, policyById, items, gates, totalWidth: widthOf(routes),
    totalKBps: sumRate(routes), bypass: base.bypass ? policyById[base.bypass.id] : null };
}

export function replayRate(kbps: number | undefined) {
  return kbps ? formatRate(kbps) : '0 B';
}
