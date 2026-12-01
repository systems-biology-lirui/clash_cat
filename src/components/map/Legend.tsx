import type { RoutingView } from '../../lib/derive';
import { CAT_OUT_X, dragPreviewPath, MAP } from '../../lib/geometry';
import type { Point, PolicyId } from '../../types';
import { BasketIcon, DashedIcon, DragIcon, SignalBars, WidthIcon } from '../icons';

/** The only place that explains the encodings. Keep it to short labels. */
export function MapLegend({ isRule }: { isRule: boolean }) {
  return (
    <div className="mc-legend">
      <span className="mc-legend__item">
        <WidthIcon />
        Width &amp; kitten size = traffic
      </span>
      <span className="mc-legend__item">
        <SignalBars bars={2} />
        Kitten speed = latency
      </span>
      <span className="mc-legend__item">
        <BasketIcon />
        Basket: cats sit by latency, left = faster
      </span>
      <span className="mc-legend__item">
        <DashedIcon />
        Dashed = direct
      </span>
      {isRule && (
        <span className="mc-legend__item">
          <DragIcon />
          Drag a site onto a basket to reroute it
        </span>
      )}
    </div>
  );
}

export interface DragState {
  siteId: string;
  /** Pointer position in map coordinates. */
  point: Point;
  /** Basket (or DIRECT) under the pointer. */
  over: PolicyId | null;
}

/** Dashed line from the dragged pill to the pointer; it snaps to the cat under the pointer. */
export function DragPreview({ view, drag }: { view: RoutingView; drag: DragState }) {
  const item = view.items.find((entry) => entry.route?.site.id === drag.siteId);
  const target = drag.over ? view.policyById[drag.over] : undefined;
  const to: Point = target
    ? { x: CAT_OUT_X, y: target.y }
    : {
        x: Math.max(0, Math.min(MAP.width, drag.point.x)),
        y: Math.max(0, Math.min(view.mapHeight, drag.point.y)),
      };
  const height = view.mapHeight;
  return (
    <svg className="mc-layer" width={MAP.width} height={height} viewBox={`0 0 ${MAP.width} ${height}`} aria-hidden="true">
      <path
        className="mc-drag"
        d={dragPreviewPath({ x: MAP.siteLeft, y: item ? item.y : MAP.centerY }, to)}
        stroke="#5B3FB0"
        strokeWidth={3}
      />
      <circle cx={Math.round(to.x)} cy={Math.round(to.y)} r={7} fill="#5B3FB0" />
    </svg>
  );
}
