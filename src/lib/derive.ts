import { DIRECT_ID } from '../data/demo';
import type { Mode, Point, ProxyNode, Rule, Site } from '../types';
import { simulateTraffic } from './encodings';
import { nodePositions, sitePositions } from './geometry';
import { matchRule, orderedRules, resolveNodeId, type RuleMatch } from './rules';

/** One website and where its traffic currently goes. */
export interface SiteRoute {
  site: Site;
  /** Position of the site in the list (also used to de-phase animations). */
  index: number;
  /** Vertical centre of the website pill on the map. */
  y: number;
  /** Matched rule. Still filled in Global / Direct mode, where it is skipped. */
  match: RuleMatch | null;
  node: ProxyNode;
  nodePos: Point;
  kbps: number;
}

/** One node cat and the traffic it is carrying. */
export interface NodeLoad {
  id: string;
  node: ProxyNode;
  pos: Point;
  kbps: number;
  routes: SiteRoute[];
}

export interface RoutingView {
  /** Effective rule list: custom rules first, then base rules. */
  rules: Rule[];
  routes: SiteRoute[];
  loads: NodeLoad[];
  loadById: Record<string, NodeLoad>;
  routeBySite: Record<string, SiteRoute>;
  /** How many websites each rule id currently catches. */
  ruleHits: Record<string, number>;
  totalKBps: number;
}

export interface DeriveInput {
  nodes: ProxyNode[];
  sites: Site[];
  baseRules: Rule[];
  customRules: Rule[];
  mode: Mode;
  globalNodeId: string;
  tick: number;
}

/** Pure function: state in, everything the UI needs to draw out. */
export function deriveRouting(input: DeriveInput): RoutingView {
  const rules = orderedRules(input.customRules, input.baseRules);
  const positions = nodePositions(input.nodes.length);
  const siteYs = sitePositions(input.sites.length);

  const loads: NodeLoad[] = input.nodes.map((node, i) => ({
    id: node.id,
    node,
    pos: positions[i] ?? { x: 0, y: 0 },
    kbps: 0,
    routes: [],
  }));
  const loadById: Record<string, NodeLoad> = {};
  for (const load of loads) loadById[load.id] = load;
  const fallback = loadById[DIRECT_ID] ?? loads[0];

  const routes: SiteRoute[] = [];
  const routeBySite: Record<string, SiteRoute> = {};
  const ruleHits: Record<string, number> = {};
  let totalKBps = 0;

  input.sites.forEach((site, index) => {
    const match = matchRule(rules, site.host);
    const load = loadById[resolveNodeId(input.mode, match?.rule ?? null, input.globalNodeId)] ?? fallback;
    if (!load) return;
    const kbps = simulateTraffic(site.baseKBps, index, input.tick);
    const route: SiteRoute = {
      site,
      index,
      y: siteYs[index] ?? 0,
      match,
      node: load.node,
      nodePos: load.pos,
      kbps,
    };
    routes.push(route);
    routeBySite[site.id] = route;
    load.routes.push(route);
    load.kbps += kbps;
    totalKBps += kbps;
    if (match) ruleHits[match.rule.id] = (ruleHits[match.rule.id] ?? 0) + 1;
  });

  return { rules, routes, loads, loadById, routeBySite, ruleHits, totalKBps };
}
