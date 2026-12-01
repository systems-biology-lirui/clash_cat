import type { RoutingView } from '../../lib/derive';
import { itemIsLit } from '../../lib/highlight';
import type { Highlight } from '../../types';
import { Cat } from '../Cat';

interface Props {
  view: RoutingView;
  lit: Highlight | null;
  draggedSiteId: string | null;
}

/**
 * Courier kittens ride the bands: size = traffic, speed = latency of the cat.
 * Each trip has two kittens half a cycle apart. The second one only shows up on
 * lit trips, so a highlighted path looks busier while the rest stays calm.
 * Hidden entirely with `prefers-reduced-motion` (see styles.css).
 */
export function Couriers({ view, lit, draggedSiteId }: Props) {
  const anyLit = lit !== null;
  return (
    <>
      {view.items.flatMap((item) => {
        const courier = item.courier;
        if (!courier) return [];
        const isLit = itemIsLit(item, lit);
        const dragged = !!item.route && item.route.site.id === draggedSiteId;
        const riders = [
          { phase: 0, opacity: dragged ? 0.25 : !anyLit || isLit ? 1 : 0 },
          { phase: courier.cycle / 2, opacity: anyLit && isLit && !dragged ? 1 : 0 },
        ];
        return riders.map((rider, k) => (
          <span
            key={`${item.key}-${k}`}
            className="mc-courier-layer"
            style={{ height: view.mapHeight, opacity: rider.opacity }}
            aria-hidden="true"
          >
            <span
              className="mc-courier"
              style={{
                width: courier.size,
                height: courier.size,
                offsetPath: `path('${courier.path}')`,
                animationDuration: `${courier.cycle.toFixed(2)}s`,
                animationDelay: `-${(courier.delay + rider.phase).toFixed(2)}s`,
              }}
            >
              <span className="mc-courier__body">
                <Cat fur={courier.node.fur} size={courier.size} mini style={{ width: '100%', height: '100%' }} />
                <span className="mc-courier__yarn" />
              </span>
            </span>
          </span>
        ));
      })}
    </>
  );
}
