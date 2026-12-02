import type { PillItem, PolicyView, SiteRoute } from './derive';
import { MAP } from './geometry';
import type { PolicyId } from '../types';

interface PillLayout {
  expanded: PolicyId | null;
  baseHeight: number;
  staticWidth?: number;
  spacing?: number;
}

/** Lay out the visible sites and bundles, shared by the demo and the static config map. */
export function layoutPills(policies: PolicyView[], { expanded, baseHeight, staticWidth, spacing = MAP.siteSpacing }: PillLayout) {
  // Pills: per policy, the busiest websites, then "+N more" (or "Show less" when open).
  const items: PillItem[] = [];
  /** Where each pill would like to sit (same index as `items`). */
  const wants: number[] = [];
  for (const policy of policies) {
    const list = policy.routes;
    const max = Math.max(MAP.maxVisibleSites, list.filter((route) => (route.watched || route.failed)).length);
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
        width: staticWidth ?? rest.reduce((acc, route) => acc + route.width, 0),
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
      wants.push(policy.y + (k - (group.length - 1) / 2) * spacing);
    });
  }

  // … then push them apart so they never overlap (top to bottom) …
  const gapBefore = (i: number) =>
    items[i]?.policy === items[i - 1]?.policy ? spacing : spacing + MAP.siteGroupGap;
  items.forEach((item, i) => {
    const want = wants[i] ?? item.y;
    const prev = items[i - 1];
    item.y = prev ? Math.max(want, prev.y + gapBefore(i)) : Math.max(MAP.siteTop, want);
  });
  // … and keep them on the map: grow it when a bundle is open, otherwise squeeze up from the bottom.
  let mapHeight = baseHeight;
  const bottom = staticWidth === undefined ? MAP.siteBottom : mapHeight - (MAP.minHeight - MAP.siteBottom);
  const last = items[items.length - 1];
  if (last && last.y > bottom) {
    if (expanded || staticWidth !== undefined) {
      mapHeight = Math.max(mapHeight, Math.round(last.y + 30));
    } else {
      last.y = bottom;
      for (let i = items.length - 2; i >= 0; i--) {
        const item = items[i] as PillItem;
        item.y = Math.min(item.y, (items[i + 1] as PillItem).y - gapBefore(i + 1));
      }
    }
  }
  for (const item of items) item.y = Math.round(item.y);

  return { items, mapHeight };
}
