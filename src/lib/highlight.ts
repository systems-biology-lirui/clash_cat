import type { Focus, Highlight, Mode } from '../types';
import type { PillItem, SiteRoute } from './derive';

/**
 * What is lit right now. Hover wins over the pinned focus; nothing is lit while
 * a pill is being dragged; rules can only light up in Rule mode.
 */
export function activeHighlight(hover: Highlight | null, focus: Focus, mode: Mode, dragging: boolean): Highlight | null {
  if (dragging) return null;
  const lit = hover ?? focus;
  if (!lit) return null;
  if (lit.kind === 'rule' && mode !== 'rule') return null;
  return lit;
}

/** Does this website belong to the lit thing? */
export function routeIsLit(route: SiteRoute, lit: Highlight | null): boolean {
  if (!lit) return false;
  switch (lit.kind) {
    case 'site':
      return route.site.id === lit.id;
    case 'node':
      return route.node.id === lit.id;
    case 'group':
      return route.policy === lit.id;
    case 'rule':
      return route.match?.rule.id === lit.id;
  }
}

/** A bundle is lit when any website inside it is. "Show less" never is. */
export function itemIsLit(item: PillItem, lit: Highlight | null): boolean {
  if (item.route) return routeIsLit(item.route, lit);
  return item.hidden.some((route) => routeIsLit(route, lit));
}

/** Band opacity: calm when nothing is lit; lit bands stand out and the rest fade. */
export function bandOpacity(anyLit: boolean, lit: boolean): number {
  if (!anyLit) return 0.55;
  return lit ? 0.9 : 0.12;
}

export function sameHighlight(a: Highlight | null | undefined, b: Highlight | null | undefined): boolean {
  return !!a && !!b && a.kind === b.kind && a.id === b.id;
}
