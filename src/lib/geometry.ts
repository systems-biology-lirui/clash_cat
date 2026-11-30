import type { Point } from '../types';

/**
 * The routing map uses a fixed 1100 x 650 coordinate space (CSS px).
 * Every position on the map is computed here, never hard-coded in components.
 *
 *   You (laptop) ──> Rules (engine cat) ──> node cats (arc) ──> websites (column)
 */
export const MAP = {
  width: 1100,
  height: 650,
  /** Vertical centre line shared by the laptop, the trunk and the engine cat. */
  centerY: 336,
  /** Right edge of the laptop circle, where the trunk starts. */
  deviceRight: 74,
  deviceSize: 60,
  engineLeft: 150,
  /** Right edge of the engine cat, where node bands start. */
  engineRight: 250,
  engineSize: 100,
  /** Node cats are drawn at this size; bands attach at their left/right edges. */
  catSize: 84,
  nodeTop: 88,
  nodeBottom: 584,
  nodeBaseX: 560,
  /** How far the middle of the node arc bulges to the right. */
  nodeBulge: 68,
  siteLeft: 900,
  siteWidth: 196,
  siteHeight: 46,
  siteTop: 48,
  siteBottom: 612,
} as const;

const HALF_CAT = MAP.catSize / 2;
const mid = (a: number, b: number) => Math.round((a + b) / 2);

/** Centres of the node cats, spread on a gentle arc. */
export function nodePositions(count: number): Point[] {
  if (count <= 0) return [];
  if (count === 1) return [{ x: MAP.nodeBaseX + MAP.nodeBulge, y: MAP.centerY }];
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return {
      x: Math.round(MAP.nodeBaseX + MAP.nodeBulge * Math.sin(Math.PI * t)),
      y: Math.round(MAP.nodeTop + (MAP.nodeBottom - MAP.nodeTop) * t),
    };
  });
}

/** Vertical centres of the website pills. */
export function sitePositions(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [MAP.centerY];
  return Array.from({ length: count }, (_, i) =>
    Math.round(MAP.siteTop + ((MAP.siteBottom - MAP.siteTop) * i) / (count - 1)),
  );
}

/** Laptop -> engine cat. */
export function trunkPath(): string {
  return `M${MAP.deviceRight} ${MAP.centerY} L ${MAP.engineRight} ${MAP.centerY}`;
}

/** Engine cat -> left edge of a node cat. */
export function engineToNodePath(node: Point): string {
  const c = mid(MAP.engineRight, node.x - HALF_CAT);
  return `M${MAP.engineRight} ${MAP.centerY} C ${c} ${MAP.centerY}, ${c} ${node.y}, ${node.x - HALF_CAT} ${node.y}`;
}

/** Right edge of a node cat -> left edge of a website pill. */
export function nodeToSitePath(node: Point, siteY: number): string {
  const c = mid(node.x + HALF_CAT, MAP.siteLeft);
  return `M${node.x + HALF_CAT} ${node.y} C ${c} ${node.y}, ${c} ${siteY}, ${MAP.siteLeft} ${siteY}`;
}

/** The whole trip of a courier kitten: laptop -> engine -> node cat -> website. */
export function courierPath(node: Point, siteY: number): string {
  const c1 = mid(MAP.engineRight, node.x - HALF_CAT);
  const c2 = mid(node.x + HALF_CAT, MAP.siteLeft);
  return (
    `M${MAP.deviceRight} ${MAP.centerY} L ${MAP.engineRight} ${MAP.centerY} ` +
    `C ${c1} ${MAP.centerY}, ${c1} ${node.y}, ${node.x - HALF_CAT} ${node.y} ` +
    `L ${node.x + HALF_CAT} ${node.y} ` +
    `C ${c2} ${node.y}, ${c2} ${siteY}, ${MAP.siteLeft} ${siteY}`
  );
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

/** Length of `courierPath(node, siteY)` in px. Used to turn speed into duration. */
export function courierPathLength(node: Point, siteY: number): number {
  const c1 = mid(MAP.engineRight, node.x - HALF_CAT);
  const c2 = mid(node.x + HALF_CAT, MAP.siteLeft);
  const trunk = MAP.engineRight - MAP.deviceRight;
  const toNode = cubicLength(
    { x: MAP.engineRight, y: MAP.centerY },
    { x: c1, y: MAP.centerY },
    { x: c1, y: node.y },
    { x: node.x - HALF_CAT, y: node.y },
  );
  const toSite = cubicLength(
    { x: node.x + HALF_CAT, y: node.y },
    { x: c2, y: node.y },
    { x: c2, y: siteY },
    { x: MAP.siteLeft, y: siteY },
  );
  return trunk + toNode + MAP.catSize + toSite;
}

/** Dashed preview line while dragging a website towards a cat. */
export function dragPreviewPath(from: Point, to: Point): string {
  const c = mid(from.x, to.x);
  return `M${from.x} ${from.y} C ${c} ${from.y}, ${c} ${Math.round(to.y)}, ${Math.round(to.x)} ${Math.round(to.y)}`;
}

/** Id of the node whose centre is closest to `p`, within `radius` px. */
export function nearestNode<T extends { id: string; pos: Point }>(items: T[], p: Point, radius = 72): string | null {
  let best: string | null = null;
  let bestDistance = radius;
  for (const item of items) {
    const distance = Math.hypot(p.x - item.pos.x, p.y - item.pos.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = item.id;
    }
  }
  return best;
}
