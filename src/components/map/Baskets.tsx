import type { RoutingView } from '../../lib/derive';
import { latencyPosition } from '../../lib/encodings';
import { MAP, trackX } from '../../lib/geometry';
import { COAT_COLORS } from '../../theme';
import type { Focus, Highlight, PolicyId } from '../../types';
import { Cat } from '../Cat';
import { cx } from '../cx';

interface BasketProps {
  view: RoutingView;
  lit: Highlight | null;
  focus: Focus;
  /** Basket under a dragged pill. */
  dropTarget: PolicyId | null;
  onToggle: (groupId: string) => void;
  onHover: (spot: Highlight) => void;
  onUnhover: (spot: Highlight) => void;
}

/** One basket per policy group: a soft card with a wicker rim. Drawn below the bands. */
export function Baskets({ view, lit, focus, dropTarget, onToggle, onHover, onUnhover }: BasketProps) {
  return (
    <>
      {view.policies.map((policy) => {
        if (policy.basketTop === null || !policy.group) return null;
        const spot: Highlight = { kind: 'group', id: policy.id };
        const count = policy.routes.length;
        const focused = focus?.kind === 'group' && focus.id === policy.id;
        return (
          <button
            key={policy.id}
            type="button"
            className={cx(
              'mc-basket',
              lit?.kind === 'group' && lit.id === policy.id && 'is-lit',
              focused && 'is-focused',
              dropTarget === policy.id && 'is-over',
            )}
            style={{ top: policy.basketTop }}
            aria-label={`${policy.name} group, ${count} ${count === 1 ? 'website' : 'websites'}`}
            aria-pressed={focused}
            onClick={() => onToggle(policy.id)}
            onMouseEnter={() => onHover(spot)}
            onMouseLeave={() => onUnhover(spot)}
          >
            <span className="mc-display mc-basket__name">{policy.name}</span>
            <span className="mc-basket__wicker" aria-hidden="true" />
          </button>
        );
      })}
    </>
  );
}

interface HeadProps {
  view: RoutingView;
  onSelect: (groupId: string, nodeId: string) => void;
}

/**
 * Every member of a group sits on the basket rim as a small head, placed by
 * latency (log scale, left = faster). The awake one is the selected member;
 * clicking a sleeping head wakes it (selects it for the group).
 */
export function MemberHeads({ view, onSelect }: HeadProps) {
  const half = MAP.headSize / 2;
  return (
    <>
      {view.policies.flatMap((policy) => {
        const group = policy.group;
        if (!group || policy.basketTop === null) return [];
        const trackY = policy.basketTop + MAP.basketTrackY;
        return group.members.map((id) => {
          const node = view.loadById[id]?.node;
          if (!node) return null;
          const on = policy.node.id === id;
          return (
            <button
              key={`${group.id}-${id}`}
              type="button"
              className={cx('mc-head', on && 'is-on')}
              style={{
                left: Math.round(trackX(latencyPosition(node.latencyMs)) - half),
                top: trackY - half,
                borderColor: on ? COAT_COLORS[node.fur].band : undefined,
              }}
              title={`${node.name} · ${node.latencyMs} ms`}
              aria-label={`Use ${node.name} for ${group.name}, ${node.latencyMs} ms`}
              aria-pressed={on}
              onClick={() => onSelect(group.id, id)}
            >
              <Cat fur={node.fur} size={20} mini sleeping={!on} />
            </button>
          );
        });
      })}
    </>
  );
}
