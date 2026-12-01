import { DIRECT_ID } from '../../data/demo';
import type { RoutingView } from '../../lib/derive';
import { MAP } from '../../lib/geometry';
import { COAT_COLORS } from '../../theme';
import type { Focus, Highlight, PolicyId } from '../../types';
import { Cat } from '../Cat';
import { cx } from '../cx';
import { SignalBars } from '../icons';

interface Props {
  view: RoutingView;
  lit: Highlight | null;
  focus: Focus;
  isRule: boolean;
  dragging: boolean;
  dropTarget: PolicyId | null;
  onToggle: (nodeId: string) => void;
  onHover: (spot: Highlight) => void;
  onUnhover: (spot: Highlight) => void;
}

/**
 * The working cat of each policy: the selected member in front of its basket,
 * or the white DIRECT cat. Name tag above with signal bars and latency.
 * Sleeps (closed eyes, "z") when it carries nothing.
 */
export function PolicyCats({ view, lit, focus, isRule, dragging, dropTarget, onToggle, onHover, onUnhover }: Props) {
  return (
    <>
      {view.policies.map((policy) => {
        const node = policy.node;
        const busy = policy.routes.length > 0;
        const spot: Highlight = { kind: 'node', id: node.id };
        const isLit =
          !!lit &&
          ((lit.kind === 'node' && lit.id === node.id) ||
            (lit.kind === 'group' && lit.id === policy.id) ||
            (lit.kind === 'site' && view.routeBySite[lit.id]?.policy === policy.id));
        const over = dropTarget === policy.id;
        const ring = isLit || over || (dragging && isRule);
        return (
          <button
            key={policy.id}
            type="button"
            className={cx('mc-pcat', !busy && !dragging && 'is-idle')}
            style={{ left: MAP.catX - 80, top: policy.y - 62 }}
            aria-pressed={focus?.kind === 'node' && focus.id === node.id}
            aria-label={`${node.name}${policy.id === DIRECT_ID ? '' : ` in ${policy.name}`}, ${node.latencyMs} ms`}
            onClick={() => onToggle(node.id)}
            onMouseEnter={() => onHover(spot)}
            onMouseLeave={() => onUnhover(spot)}
          >
            <span className={cx('mc-pcat__tag', (isLit || over) && 'is-active')}>
              <span className="mc-display mc-pcat__name">{node.name}</span>
              <SignalBars ms={node.latencyMs} />
              <span className="mc-pcat__ms">{node.latencyMs} ms</span>
            </span>
            <span className={cx('mc-pcat__cat', over && 'is-over')} aria-hidden="true">
              {ring && <span className={cx('mc-pcat__ring', (isLit || over) && 'is-active')} />}
              <Cat fur={node.fur} size={MAP.catSize} whiskers blink collar={COAT_COLORS[node.fur].band} sleeping={!busy} />
              {!busy && <span className="mc-display mc-pcat__z">z</span>}
            </span>
          </button>
        );
      })}
    </>
  );
}
