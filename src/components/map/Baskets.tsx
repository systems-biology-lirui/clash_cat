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
            style={{ top: policy.basketTop, height: policy.config?.height }}
            aria-label={policy.config?.label ?? `${policy.name} group, ${count} ${count === 1 ? 'website' : 'websites'}`}
            aria-pressed={focused}
            onClick={() => onToggle(policy.id)}
            onMouseEnter={() => onHover(spot)}
            onMouseLeave={() => onUnhover(spot)}
          >
            <span className="mc-display mc-basket__name" title={policy.config?.label}>
              {policy.config && policy.config.count !== null ? (
                <>
                  <span className="mc-config-basket-name">{policy.name}</span>
                  <span className="mc-config-basket-count">{policy.config.count} {policy.config.count === 1 ? 'rule' : 'rules'}</span>
                </>
              ) : policy.name}
            </span>
            <span className="mc-basket__wicker" aria-hidden="true" />
          </button>
        );
      })}
    </>
  );
}

interface HeadProps {
  view: RoutingView;
  onSelect?: (groupId: string, nodeId: string) => void;
  onInspect?: (spot: Highlight) => void;
}

/**
 * Every member of a group sits on the basket rim as a small head, placed by
 * latency (log scale, left = faster). The awake one is the selected member;
 * clicking a sleeping head wakes it (selects it for the group).
 */
export function MemberHeads({ view, onSelect, onInspect }: HeadProps) {
  const half = MAP.headSize / 2;
  return (
    <>
      {view.policies.flatMap((policy) => {
        const group = policy.group;
        if (!group || policy.basketTop === null) return [];
        if (policy.config) {
          const { rim, height } = policy.config;
          const y = policy.basketTop + height - (MAP.basketHeight - MAP.basketTrackY);
          return rim.map((item, i) => {
            const width = Math.min(MAP.headSize, Math.floor(MAP.trackWidth / rim.length));
            if (item.caption && item.fur) return <button type="button" key={item.id} className="mc-rim-option"
              style={{ left: MAP.basketLeft, top: y - half, width: MAP.basketWidth }}
              onClick={() => onInspect?.({ kind: 'node', id: item.id })} title={item.label}>
              <Cat fur={item.fur} size={20} mini sleeping={item.caption !== 'Selected'} />
              <strong>{item.label}</strong><small>{item.caption}</small>
            </button>;
            let label = item.label;
            if (item.kind === 'more') label = `Inspect more members of ${group.name}`;
            if (item.kind === 'provider') label = `Provider: ${item.label} (not loaded)`;
            return (
              <button
                key={`${group.id}-${item.id}`}
                type="button"
                className={cx('mc-head', 'mc-config-head', item.kind === 'provider' && 'is-provider',
                  item.kind === 'group' && 'is-group', item.auto && 'is-auto-group')}
                style={{ left: trackX((i + .5) / rim.length) - width / 2, top: y - half, width }}
                title={label}
                aria-label={label}
                onClick={() => {
                  if (item.kind === 'node') onInspect?.({ kind: 'node', id: item.id });
                  else onInspect?.({ kind: 'group', id: item.kind === 'group' ? item.id : group.id });
                }}
              >
                {item.fur && <Cat fur={item.fur} size={20} mini />}
                {item.kind === 'group' && !item.fur && <span aria-hidden="true">?</span>}
                {item.kind === 'provider' && <span aria-hidden="true">P</span>}
                {item.kind === 'auto' && <span aria-hidden="true">+</span>}
                {item.kind === 'more' && <span>{item.label}</span>}
              </button>
            );
          });
        }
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
              onClick={() => onSelect?.(group.id, id)}
            >
              <Cat fur={node.fur} size={20} mini sleeping={!on} />
            </button>
          );
        });
      })}
    </>
  );
}
