import { DIRECT_ID } from '../data/demo';
import type { GateView, PillItem, PolicyView, RoutingView } from './derive';
import type { PolicyId, Point, ProxyGroup } from '../types';

/**
 * The routing map uses a fixed 1100 px wide coordinate space (CSS px).
 * Every position on the map comes from here; components never hard-code them.
 *
 *   You ─ Rules cat ─ rule gates ─ baskets (groups) + DIRECT ─ website pills
 *   x:    12–76       130–210      300–440      540–740 (cat at 640)    860–1080
 */
export const MAP = {
  width: 1100,
  /** Height with every "+N more" bundle closed. Opening one can make the map taller. */
  minHeight: 656,
  /** Vertical centre of the laptop, the trunk and the Rules cat. */
  centerY: 330,

  laptopLeft: 12,
  laptopWidth: 64,
  laptopHeight: 56,
  /** Right edge of the laptop, where the trunk starts. */
  laptopRight: 76,

  ruleCatLeft: 130,
  ruleCatSize: 80,
  /** Right edge of the Rules cat, where the bands fan out to the gates. */
  ruleCatRight: 210,

  gateLeft: 300,
  gateRight: 440,

  basketLeft: 540,
  basketWidth: 200,
  basketHeight: 150,
  basketFirstTop: 16,
  /** Distance from one basket top to the next. */
  basketStep: 168,
  /** Centre of the selected cat, measured from the basket top. */
  basketCatY: 88,
  /** Latency track (the basket rim), measured from the basket top. */
  basketTrackY: 136,
  trackLeft: 560,
  trackWidth: 160,
  /** Member heads on the track. */
  headSize: 28,

  /** Centre x of every policy cat (the selected cat of a basket, and DIRECT). */
  catX: 640,
  catSize: 56,
  /** DIRECT cat centre, measured down from the bottom of the last basket. */
  directGap: 88,

  siteLeft: 860,
  siteWidth: 220,
  siteHeight: 38,
  /** Centre-to-centre distance of pills in the same policy. */
  siteSpacing: 44,
  /** Extra space between the pills of two policies. */
  siteGroupGap: 12,
  siteTop: 36,
  siteBottom: 630,
  /** Pills shown per policy before the rest is bundled into "+N more". */
  maxVisibleSites: 3,

  /** Drop targets while dragging a pill. */
  dropMargin: 12,
  directDropRadius: 64,

  /** x of the Bézier control points of each band segment. */
  ctrl: { fan: 255, gate: 526, site: 764, bypass: 411 },
} as const;

export const CONFIG_MAP = {
  compactHeight: 120,
  compactStep: 136,
  compactCat: 36,
  compactTag: 22,
  inlineLane: 98,
  dialerX: 596,
  maxGates: 14,
  liveGates: 6,
  liveSiteSpacing: 50,
  maxMembers: 6,
  band: 3,
  gate: { height: 44, gap: 4 },
} as const;

/** Left edge of a policy cat: where its incoming bands end. */
export const CAT_IN_X = MAP.catX - MAP.catSize / 2;
/** Right edge of a policy cat: where its outgoing bands start. */
export const CAT_OUT_X = MAP.catX + MAP.catSize / 2;

/** A band with no length; bands that should vanish morph into this. */
export const HIDDEN_PATH = `M${MAP.ruleCatRight} ${MAP.centerY} L ${MAP.ruleCatRight + 1} ${MAP.centerY}`;

/** One decimal place keeps path strings short and stable. */
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface PolicyLayout {
  /** Basket top per group id. DIRECT has no basket. */
  basketTop: Record<string, number>;
  /** Centre y of the policy cat, per policy id (groups and DIRECT). */
  anchor: Record<PolicyId, number>;
  /** Map height when no bundle is open. */
  baseHeight: number;
}

export function configPolicyLayout(policies: Array<{ id: PolicyId; basket: boolean }>, centered = false) {
  const compact = policies.filter((policy) => policy.basket).length > 5;
  const basketHeight = compact ? CONFIG_MAP.compactHeight : MAP.basketHeight;
  const basketStep = compact ? CONFIG_MAP.compactStep : MAP.basketStep;
  const basketTop: Record<PolicyId, number> = {};
  const anchor: Record<PolicyId, number> = {};
  const lanesHeight = policies.reduce((sum, policy) => sum + (policy.basket ? basketStep : CONFIG_MAP.inlineLane), 0);
  let top = centered ? Math.max(MAP.basketFirstTop, MAP.centerY - lanesHeight / 2) : MAP.basketFirstTop;
  for (const policy of policies) {
    if (policy.basket) basketTop[policy.id] = top;
    anchor[policy.id] = top + (policy.basket ? basketHeight - (compact ? 44 : 62) : CONFIG_MAP.inlineLane / 2);
    top += policy.basket ? basketStep : CONFIG_MAP.inlineLane;
  }
  return { basketTop, anchor, baseHeight: Math.max(MAP.minHeight, top + 28), basketHeight };
}

/** Trim unused canvas above and below a live graph, in the same coordinates as its bands. */
export function liveBounds(view: Pick<RoutingView, 'policies' | 'gates' | 'items'>) {
  let top = MAP.centerY - 60;
  let bottom = MAP.centerY + 66;
  for (const policy of view.policies) {
    if (policy.config?.kind === 'hidden') continue;
    top = Math.min(top, policy.basketTop ?? policy.y - 64);
    bottom = Math.max(bottom, policy.basketTop === null ? policy.y + 40 : policy.basketTop + (policy.config?.height ?? MAP.basketHeight));
  }
  for (const gate of view.gates) {
    top = Math.min(top, gate.y - gate.height / 2);
    bottom = Math.max(bottom, gate.y + gate.height / 2);
  }
  for (const item of view.items) {
    top = Math.min(top, item.y - MAP.siteHeight / 2);
    bottom = Math.max(bottom, item.y + MAP.siteHeight / 2);
  }
  return { top: top - 18, height: bottom - top + 36 };
}

/** Baskets stack from the top; the DIRECT cat sits below the last basket. */
export function policyLayout(groups: ProxyGroup[]): PolicyLayout {
  const basketTop: Record<string, number> = {};
  const anchor: Record<PolicyId, number> = {};
  groups.forEach((group, i) => {
    const top = MAP.basketFirstTop + i * MAP.basketStep;
    basketTop[group.id] = top;
    anchor[group.id] = top + MAP.basketCatY;
  });
  const lastBottom =
    groups.length > 0
      ? MAP.basketFirstTop + (groups.length - 1) * MAP.basketStep + MAP.basketHeight
      : MAP.centerY - MAP.directGap;
  anchor[DIRECT_ID] = lastBottom + MAP.directGap;
  return { basketTop, anchor, baseHeight: Math.max(MAP.minHeight, anchor[DIRECT_ID] + 66) };
}

/** Rule gates get smaller when there are many rules. */
export function gateMetrics(count: number): { height: number; gap: number } {
  return count <= 9 ? { height: 40, gap: 10 } : { height: 32, gap: 6 };
}

/** Centre y of each rule gate: a column centred on the Rules cat, kept inside the map. */
export function gateCenters(count: number, mapHeight: number, { height, gap } = gateMetrics(count)): number[] {
  const total = count * height + Math.max(0, count - 1) * gap;
  const top = Math.max(8, Math.min(mapHeight - 8 - total, Math.round(MAP.centerY - total / 2)));
  return Array.from({ length: count }, (_, i) => top + i * (height + gap) + height / 2);
}

/** x of a member head on its basket track: faster cats sit further left. */
export function trackX(position01: number): number {
  return MAP.trackLeft + position01 * MAP.trackWidth;
}

// ---------- Band paths ----------

/** Laptop -> Rules cat. */
export function trunkPath(): string {
  return `M${MAP.laptopRight} ${MAP.centerY} L ${MAP.ruleCatLeft} ${MAP.centerY}`;
}

/** Rules cat (at stack position `yFan`) -> left edge of a gate. */
export function fanPath(yFan: number, gateY: number): string {
  const c = MAP.ctrl.fan;
  return `M${MAP.ruleCatRight} ${r1(yFan)} C ${c} ${r1(yFan)}, ${c} ${gateY}, ${MAP.gateLeft} ${gateY}`;
}

/** Right edge of a gate -> policy cat (at stack position `yIn`). */
export function gateOutPath(gateY: number, yIn: number, catSize: number = MAP.catSize): string {
  const c = MAP.ctrl.gate;
  return `M${MAP.gateRight} ${gateY} C ${c} ${gateY}, ${c} ${r1(yIn)}, ${MAP.catX - catSize / 2} ${r1(yIn)}`;
}

/** Policy cat (at stack position `yOut`) -> left edge of a pill. */
export function sitePath(yOut: number, pillY: number, catSize: number = MAP.catSize): string {
  const c = MAP.ctrl.site;
  return `M${MAP.catX + catSize / 2} ${r1(yOut)} C ${c} ${r1(yOut)}, ${c} ${pillY}, ${MAP.siteLeft} ${pillY}`;
}

/** Global / Direct mode: Rules cat -> the one policy cat that takes everything. */
export function bypassPath(anchorY: number, catSize: number = MAP.catSize): string {
  const c = MAP.ctrl.bypass;
  return `M${MAP.ruleCatRight} ${MAP.centerY} C ${c} ${MAP.centerY}, ${c} ${anchorY}, ${MAP.catX - catSize / 2} ${anchorY}`;
}

// ---------- Courier trips ----------

export interface Trip {
  path: string;
  /** Length in px, used to turn kitten speed into a duration. */
  length: number;
}

/** Approximate length of a cubic Bézier curve by sampling. */
export function cubicLength(p0: Point, p1: Point, p2: Point, p3: Point, steps = 24): number {
  let length = 0;
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const a = mt * mt * mt;
    const b = 3 * mt * mt * t;
    const c = 3 * mt * t * t;
    const d = t * t * t;
    const point = {
      x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
      y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
    };
    length += Math.hypot(point.x - prev.x, point.y - prev.y);
    prev = point;
  }
  return length;
}

/** Curve from (x0, y0) to (x1, y1) with both control points at x = cx. */
const sCurve = (x0: number, y0: number, cx: number, x1: number, y1: number) =>
  cubicLength({ x: x0, y: y0 }, { x: cx, y: y0 }, { x: cx, y: y1 }, { x: x1, y: y1 });

/** The last leg of every trip: through the policy cat, then out to the pill. */
function tail(yIn: number, yOut: number, pillY: number, catSize: number): Trip {
  const end = MAP.catX + catSize / 2;
  const c = MAP.ctrl.site;
  return {
    path: ` L ${end} ${r1(yOut)} C ${c} ${r1(yOut)}, ${c} ${pillY}, ${MAP.siteLeft} ${pillY}`,
    length: Math.hypot(catSize, yOut - yIn) + sCurve(end, yOut, c, MAP.siteLeft, pillY),
  };
}

/** Rule mode: laptop -> Rules cat -> gate -> policy cat -> pill, following the bands. */
export function gateTrip(yFan: number, gateY: number, yIn: number, yOut: number, pillY: number, catSize: number = MAP.catSize): Trip {
  const { centerY: cy, laptopRight, ruleCatLeft, ruleCatRight, gateLeft, gateRight, ctrl } = MAP;
  const entry = MAP.catX - catSize / 2;
  const end = tail(yIn, yOut, pillY, catSize);
  const path =
    `M${laptopRight} ${cy} L ${ruleCatLeft} ${cy} L ${ruleCatRight} ${r1(yFan)} ` +
    `C ${ctrl.fan} ${r1(yFan)}, ${ctrl.fan} ${gateY}, ${gateLeft} ${gateY} L ${gateRight} ${gateY} ` +
    `C ${ctrl.gate} ${gateY}, ${ctrl.gate} ${r1(yIn)}, ${entry} ${r1(yIn)}` +
    end.path;
  const length =
    ruleCatLeft -
    laptopRight +
    Math.hypot(ruleCatRight - ruleCatLeft, yFan - cy) +
    sCurve(ruleCatRight, yFan, ctrl.fan, gateLeft, gateY) +
    (gateRight - gateLeft) +
    sCurve(gateRight, gateY, ctrl.gate, entry, yIn) +
    end.length;
  return { path, length };
}

/** Global / Direct mode: laptop -> Rules cat -> straight to the policy cat -> pill. */
export function bypassTrip(anchorY: number, yOut: number, pillY: number, catSize: number = MAP.catSize): Trip {
  const { centerY: cy, laptopRight, ruleCatLeft, ruleCatRight, ctrl } = MAP;
  const entry = MAP.catX - catSize / 2;
  const end = tail(anchorY, yOut, pillY, catSize);
  const path =
    `M${laptopRight} ${cy} L ${ruleCatLeft} ${cy} L ${ruleCatRight} ${cy} ` +
    `C ${ctrl.bypass} ${cy}, ${ctrl.bypass} ${anchorY}, ${entry} ${anchorY}` +
    end.path;
  const length = ruleCatRight - laptopRight + sCurve(ruleCatRight, cy, ctrl.bypass, entry, anchorY) + end.length;
  return { path, length };
}

// ---------- Dragging ----------

/** Dashed preview line while dragging a pill towards a basket. */
export function dragPreviewPath(from: Point, to: Point): string {
  const mx = Math.round((from.x + to.x) / 2);
  const ty = Math.round(to.y);
  return `M${from.x} ${from.y} C ${mx} ${from.y}, ${mx} ${ty}, ${Math.round(to.x)} ${ty}`;
}

/**
 * Which policy is under the pointer: a basket (with a small margin), or the
 * DIRECT cat (within `directDropRadius`). Null when over nothing.
 */
export function hitPolicy(p: Point, layout: PolicyLayout): PolicyId | null {
  const m = MAP.dropMargin;
  for (const [id, top] of Object.entries(layout.basketTop)) {
    const inX = p.x >= MAP.basketLeft - m && p.x <= MAP.basketLeft + MAP.basketWidth + m;
    const inY = p.y >= top - m && p.y <= top + MAP.basketHeight + m;
    if (inX && inY) return id;
  }
  const directY = layout.anchor[DIRECT_ID];
  if (directY !== undefined && Math.hypot(p.x - MAP.catX, p.y - directY) < MAP.directDropRadius) return DIRECT_ID;
  return null;
}

/** A directional link that skirts the labels and sleeping cats on the basket rims. */
export function dialerLeg(from: PolicyView, to: PolicyView) {
  const edge = MAP.catX - (to.config?.catSize ?? MAP.catSize) / 2;
  const start = MAP.catX - (from.config?.catSize ?? MAP.catSize) / 2;
  const bend = MAP.basketLeft - 18;
  const mid = (from.y + to.y) / 2;
  const path = `M${start} ${from.y} C ${bend} ${from.y}, ${bend} ${from.y}, ${bend} ${mid} S ${bend} ${to.y}, ${edge} ${to.y}`;
  const length = cubicLength({ x: start, y: from.y }, { x: bend, y: from.y }, { x: bend, y: from.y }, { x: bend, y: mid })
    + cubicLength({ x: bend, y: mid }, { x: bend, y: to.y }, { x: bend, y: to.y }, { x: edge, y: to.y });
  return { path, x: bend, y: mid, down: to.y > from.y, length };
}

/** Gates, failed traces and couriers all enter the same first cat. */
export function entryPolicy(view: RoutingView, exit: PolicyView) {
  const first = view.via?.get(exit.id)?.[0];
  return first ? view.policyById[first] : exit;
}

export function frameTrip(view: RoutingView, item: PillItem, gate?: GateView): Trip {
  const exit = view.policyById[item.policy];
  const entry = entryPolicy(view, exit);
  const branch = gate?.branches?.find(branch => branch.target === exit.id);
  const y = branch?.y ?? entry.y;
  const hops = view.via?.get(exit.id);
  if (!hops?.length) return gate
    ? gateTrip(gate.yFan, gate.y, y, item.yOut, item.y, exit.config?.catSize)
    : bypassTrip(exit.y, item.yOut, item.y, exit.config?.catSize);

  const size = entry.config?.catSize ?? MAP.catSize;
  const prefix = gate ? [trunkPath(), fanPath(gate.yFan, gate.y), gateOutPath(gate.y, y, size)]
    : [trunkPath(), bypassPath(entry.y, size)];
  let length = MAP.ruleCatRight - MAP.laptopRight;
  length += gate ? sCurve(MAP.ruleCatRight, gate.yFan, MAP.ctrl.fan, MAP.gateLeft, gate.y)
    + MAP.gateRight - MAP.gateLeft + sCurve(MAP.gateRight, gate.y, MAP.ctrl.gate, MAP.catX - size / 2, y)
    : sCurve(MAP.ruleCatRight, MAP.centerY, MAP.ctrl.bypass, MAP.catX - size / 2, entry.y);
  let from = entry;
  for (const id of [...hops.slice(1), exit.id]) {
    const to = view.policyById[id];
    const leg = dialerLeg(from, to);
    prefix.push(leg.path);
    length += leg.length;
    from = to;
  }
  const end = tail(exit.y, item.yOut, item.y, exit.config?.catSize ?? MAP.catSize);
  const path = prefix.join(' ').replace(/ M/g, ' L') + end.path;
  return { path, length: length + end.length };
}

/** The point on an incoming cubic band where the replay hop is drawn. */
export function dialerPosition(gateY: number | undefined, anchor: number, catSize: number = MAP.catSize, xPosition: number = CONFIG_MAP.dialerX): number {
  const control = gateY === undefined ? MAP.ctrl.bypass : MAP.ctrl.gate;
  const start = gateY === undefined ? MAP.ruleCatRight : MAP.gateRight;
  const end = MAP.catX - catSize / 2;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) / 2;
    const x = (1 - t) ** 3 * start + 3 * (1 - t) * t * control + t ** 3 * end;
    if (x < xPosition) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  const from = gateY ?? MAP.centerY;
  return from + (anchor - from) * t * t * (3 - 2 * t);
}

/** Keep dialer cats to the left of the exit cat, in traversal order. */
export function dialerPositions(count: number): number[] {
  const spacing = Math.min(30, (CONFIG_MAP.dialerX - MAP.gateRight - 16) / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => CONFIG_MAP.dialerX - (count - 1 - i) * spacing);
}
