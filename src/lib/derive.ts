import { DIRECT_ID } from '../data/demo';
import type { Mode, PolicyId, ProxyGroup, ProxyNode, Rule, Site } from '../types';
import { bandWidth, courierCycle, ENCODING, kittenSize, simulateTraffic } from './encodings';
import { bypassTrip, gateCenters, gateMetrics, gateTrip, MAP, policyLayout, type PolicyLayout } from './geometry';
import { nodeForPolicy, policyIds, policyName } from './policies';
import { matchRule, orderedRules, resolvePolicy, type RuleMatch } from './rules';

/** One website and where its traffic currently goes. */
export interface SiteRoute {
  site: Site;
  /** Position in the site list; also de-phases the traffic wobble and the kittens. */
  index: number;
  /** Matched rule. Still filled in Global / Direct mode, where rules are skipped. */
  match: RuleMatch | null;
  policy: PolicyId;
  /** The cat that carries it: the selected member of its group, or DIRECT. */
  node: ProxyNode;
  kbps: number;
  /** Width of its yarn band in px. */
  width: number;
}

/** A basket (group) or the DIRECT lane, with the websites it carries. */
export interface PolicyView {
  id: PolicyId;
  name: string;
  group: ProxyGroup | null;
  node: ProxyNode;
  /** Centre y of the policy cat. */
  y: number;
  /** Top of the basket; null for DIRECT. */
  basketTop: number | null;
  kbps: number;
  /** Websites, busiest first (by base traffic, so the order is stable). */
  routes: SiteRoute[];
}

/** One cat and everything it carries, across all groups that use it. */
export interface NodeLoad {
  node: ProxyNode;
  kbps: number;
  routes: SiteRoute[];
}

/** A rule as a gate card in the middle of the map. */
export interface GateView {
  rule: Rule;
  index: number;
  /** Centre y of the gate card. */
  y: number;
  height: number;
  /** Width of the band through this gate: the sum of its websites' bands. */
  width: number;
  routes: SiteRoute[];
  /** Where its band leaves the Rules cat (stacked, top to bottom). */
  yFan: number;
  /** Where its band reaches its policy cat (stacked per policy). */
  yIn: number;
}

/** A courier kitten's trip. Two kittens ride each trip, half a cycle apart. */
export interface Courier {
  path: string;
  /** Full cycle (travel + rest) in seconds. */
  cycle: number;
  /** Start offset in seconds, so kittens don't all leave together. */
  delay: number;
  size: number;
  node: ProxyNode;
}

/** A pill in the website column: a website, a "+N more" bundle or a "Show less" button. */
export interface PillItem {
  key: string;
  kind: 'site' | 'bundle' | 'less';
  policy: PolicyId;
  /** Centre y of the pill. */
  y: number;
  /** Where its band leaves the policy cat (stacked per policy). */
  yOut: number;
  /** Band width (0 for "Show less"). */
  width: number;
  kbps: number;
  /** The website, for `kind: 'site'`. */
  route: SiteRoute | null;
  /** The websites inside a bundle, for `kind: 'bundle'`. */
  hidden: SiteRoute[];
  courier: Courier | null;
}

export interface RoutingView {
  /** Effective rule list: custom rules first, then base rules. */
  rules: Rule[];
  routes: SiteRoute[];
  routeBySite: Record<string, SiteRoute>;
  policies: PolicyView[];
  policyById: Record<string, PolicyView>;
  loads: NodeLoad[];
  loadById: Record<string, NodeLoad>;
  /** How many websites each rule id currently catches. */
  ruleHits: Record<string, number>;
  gates: GateView[];
  items: PillItem[];
  layout: PolicyLayout;
  /** Current map height: grows when an open bundle needs more room. */
  mapHeight: number;
  totalKBps: number;
  /** Width of the trunk: all bands together. */
  totalWidth: number;
  /** Outside Rule mode: the one policy that takes everything. */
  bypass: PolicyView | null;
}

export interface DeriveInput {
  nodes: ProxyNode[];
  groups: ProxyGroup[];
  sites: Site[];
  baseRules: Rule[];
  customRules: Rule[];
  /** Selected member per group id. */
  selected: Record<string, string>;
  mode: Mode;
  /** Policy whose "+N more" bundle is open, if any. */
  expanded: PolicyId | null;
  tick: number;
}

const byBaseTraffic = (a: SiteRoute, b: SiteRoute) => b.site.baseKBps - a.site.baseKBps;
const sum = (list: Array<{ width: number }>) => list.reduce((acc, item) => acc + item.width, 0);

/** Pure function: state in, everything the UI needs to draw out. */
export function deriveRouting(input: DeriveInput): RoutingView {
  const { nodes, groups, sites, mode, selected, expanded, tick } = input;
  const isRule = mode === 'rule';
  const rules = orderedRules(input.customRules, input.baseRules);
  const layout = policyLayout(groups);

  const nodeById: Record<string, ProxyNode> = {};
  for (const node of nodes) nodeById[node.id] = node;

  const policies: PolicyView[] = policyIds(groups).map((id) => ({
    id,
    name: policyName(id, groups),
    group: groups.find((group) => group.id === id) ?? null,
    node: nodeForPolicy(id, groups, selected, nodeById),
    y: layout.anchor[id] ?? MAP.centerY,
    basketTop: layout.basketTop[id] ?? null,
    kbps: 0,
    routes: [],
  }));
  const policyById: Record<string, PolicyView> = {};
  for (const policy of policies) policyById[policy.id] = policy;
  const directPolicy = policyById[DIRECT_ID] as PolicyView;

  const loads: NodeLoad[] = nodes.map((node) => ({ node, kbps: 0, routes: [] }));
  const loadById: Record<string, NodeLoad> = {};
  for (const load of loads) loadById[load.node.id] = load;

  // 1. Route every website: rule -> policy -> cat.
  const ruleHits: Record<string, number> = {};
  const routeBySite: Record<string, SiteRoute> = {};
  let totalKBps = 0;
  const routes: SiteRoute[] = sites.map((site, index) => {
    const match = matchRule(rules, site.host);
    const policy = policyById[resolvePolicy(mode, match?.rule ?? null)] ?? directPolicy;
    const kbps = simulateTraffic(site.baseKBps, index, tick);
    const route: SiteRoute = { site, index, match, policy: policy.id, node: policy.node, kbps, width: bandWidth(kbps) };
    policy.kbps += kbps;
    policy.routes.push(route);
    const load = loadById[policy.node.id];
    if (load) {
      load.kbps += kbps;
      load.routes.push(route);
    }
    if (match) ruleHits[match.rule.id] = (ruleHits[match.rule.id] ?? 0) + 1;
    routeBySite[site.id] = route;
    totalKBps += kbps;
    return route;
  });
  for (const policy of policies) policy.routes.sort(byBaseTraffic);

  // 2. Pills: per policy, the busiest websites, then "+N more" (or "Show less" when open).
  const max = MAP.maxVisibleSites;
  const items: PillItem[] = [];
  /** Where each pill would like to sit (same index as `items`). */
  const wants: number[] = [];
  for (const policy of policies) {
    const list = policy.routes;
    const group: PillItem[] = [];
    const siteItem = (route: SiteRoute): PillItem => ({
      key: route.site.id,
      kind: 'site',
      policy: policy.id,
      y: 0,
      yOut: policy.y,
      width: route.width,
      kbps: route.kbps,
      route,
      hidden: [],
      courier: null,
    });
    if (list.length > max && expanded !== policy.id) {
      list.slice(0, max).forEach((route) => group.push(siteItem(route)));
      const rest = list.slice(max);
      group.push({
        key: `bundle-${policy.id}`,
        kind: 'bundle',
        policy: policy.id,
        y: 0,
        yOut: policy.y,
        width: sum(rest),
        kbps: rest.reduce((acc, route) => acc + route.kbps, 0),
        route: null,
        hidden: rest,
        courier: null,
      });
    } else {
      list.forEach((route) => group.push(siteItem(route)));
      if (list.length > max) {
        group.push({
          key: `less-${policy.id}`,
          kind: 'less',
          policy: policy.id,
          y: 0,
          yOut: policy.y,
          width: 0,
          kbps: 0,
          route: null,
          hidden: [],
          courier: null,
        });
      }
    }
    // Centre each policy's pills on its cat …
    group.forEach((item, k) => {
      items.push(item);
      wants.push(policy.y + (k - (group.length - 1) / 2) * MAP.siteSpacing);
    });
  }

  // … then push them apart so they never overlap (top to bottom) …
  const gapBefore = (i: number) =>
    items[i]?.policy === items[i - 1]?.policy ? MAP.siteSpacing : MAP.siteSpacing + MAP.siteGroupGap;
  items.forEach((item, i) => {
    const want = wants[i] ?? item.y;
    const prev = items[i - 1];
    item.y = prev ? Math.max(want, prev.y + gapBefore(i)) : Math.max(MAP.siteTop, want);
  });
  // … and keep them on the map: grow it when a bundle is open, otherwise squeeze up from the bottom.
  let mapHeight = layout.baseHeight;
  const last = items[items.length - 1];
  if (last && last.y > MAP.siteBottom) {
    if (expanded) {
      mapHeight = Math.max(mapHeight, Math.round(last.y + 30));
    } else {
      last.y = MAP.siteBottom;
      for (let i = items.length - 2; i >= 0; i--) {
        const item = items[i] as PillItem;
        item.y = Math.min(item.y, (items[i + 1] as PillItem).y - gapBefore(i + 1));
      }
    }
  }
  for (const item of items) item.y = Math.round(item.y);

  // 3. Rule gates, and how wide the band through each one is.
  const centers = gateCenters(rules.length, mapHeight);
  const { height: gateHeight } = gateMetrics(rules.length);
  const gates: GateView[] = rules.map((rule, index) => ({
    rule,
    index,
    y: centers[index] ?? MAP.centerY,
    height: gateHeight,
    width: 0,
    routes: [],
    yFan: MAP.centerY,
    yIn: policyById[rule.target]?.y ?? MAP.centerY,
  }));
  const gateByRule: Record<string, GateView> = {};
  for (const gate of gates) gateByRule[gate.rule.id] = gate;
  for (const route of routes) {
    const gate = route.match ? gateByRule[route.match.rule.id] : undefined;
    if (gate) {
      gate.width += route.width;
      gate.routes.push(route);
    }
  }

  // 4. Stack the bands so flows add up: out of the Rules cat, into each cat, out of each cat.
  const totalWidth = sum(routes);
  let fan = 0;
  for (const gate of gates) {
    gate.yFan = MAP.centerY - totalWidth / 2 + fan + gate.width / 2;
    fan += gate.width;
  }
  const inTotal: Record<string, number> = {};
  const inSoFar: Record<string, number> = {};
  for (const gate of gates) {
    if (gate.width > 0) inTotal[gate.rule.target] = (inTotal[gate.rule.target] ?? 0) + gate.width;
  }
  for (const gate of gates) {
    const anchor = policyById[gate.rule.target]?.y ?? MAP.centerY;
    const target = gate.rule.target;
    if (gate.width > 0) {
      gate.yIn = anchor - (inTotal[target] ?? 0) / 2 + (inSoFar[target] ?? 0) + gate.width / 2;
      inSoFar[target] = (inSoFar[target] ?? 0) + gate.width;
    } else {
      gate.yIn = anchor;
    }
  }
  for (const policy of policies) {
    const out = items.filter((item) => item.policy === policy.id && item.width > 0).sort((a, b) => a.y - b.y);
    const outTotal = sum(out);
    let soFar = 0;
    for (const item of out) {
      item.yOut = policy.y - outTotal / 2 + soFar + item.width / 2;
      soFar += item.width;
    }
  }

  // 5. Courier kittens: size = traffic, speed = latency of the cat.
  const bypass = isRule ? null : (policyById[resolvePolicy(mode, null)] ?? directPolicy);
  const policyIndex = (id: PolicyId) => policies.findIndex((policy) => policy.id === id);
  for (const item of items) {
    if (item.width <= 0) continue;
    const policy = policyById[item.policy] as PolicyView;
    const first = item.route ?? item.hidden[0];
    const gate = first?.match ? gateByRule[first.match.rule.id] : undefined;
    const trip =
      isRule && gate
        ? gateTrip(gate.yFan, gate.y, gate.yIn, item.yOut, item.y)
        : bypassTrip(policy.y, item.yOut, item.y);
    const cycle = courierCycle(trip.length, policy.node.latencyMs);
    const seed = item.route ? item.route.index : 20 + policyIndex(item.policy);
    item.courier = {
      path: trip.path,
      cycle,
      delay: (seed * ENCODING.trip.phaseStepSec) % cycle,
      size: kittenSize(item.kbps),
      node: policy.node,
    };
  }

  return {
    rules,
    routes,
    routeBySite,
    policies,
    policyById,
    loads,
    loadById,
    ruleHits,
    gates,
    items,
    layout,
    mapHeight,
    totalKBps,
    totalWidth,
    bypass,
  };
}

/**
 * The policy whose closed "+N more" bundle hides `siteId` right now, or null
 * when the website has its own pill. Used to open the bundle when the user
 * picks a hidden website from a list.
 */
export function bundleHiding(sites: Site[], rules: Rule[], mode: Mode, siteId: string): PolicyId | null {
  const policyOf = (site: Site) => resolvePolicy(mode, matchRule(rules, site.host)?.rule ?? null);
  const site = sites.find((item) => item.id === siteId);
  if (!site) return null;
  const policy = policyOf(site);
  const ranked = sites.filter((item) => policyOf(item) === policy).sort((a, b) => b.baseKBps - a.baseKBps);
  return ranked.findIndex((item) => item.id === siteId) >= MAP.maxVisibleSites ? policy : null;
}
