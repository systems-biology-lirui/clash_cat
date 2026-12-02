import { DIRECT_ID } from '../../data/demo';
import type { RoutingView } from '../../lib/derive';
import { CONFIG_MAP, MAP } from '../../lib/geometry';
import { COAT_COLORS } from '../../theme';
import type { Focus, Highlight, PolicyId } from '../../types';
import { Cat } from '../Cat';
import { cx } from '../cx';
import { SignalBars } from '../icons';

interface Props {
  draft?: { pick: (lane: string) => void; drop: (from: string, to: string) => void };
  view: RoutingView;
  nodeLabels?: ReadonlyMap<string, string>;
  lit: Highlight | null;
  focus: Focus;
  isRule: boolean;
  dragging: boolean;
  dropTarget: PolicyId | null;
  onToggle: (nodeId: string) => void;
  onInspectPolicy?: (id: PolicyId) => void;
  onHover: (spot: Highlight) => void;
  onUnhover: (spot: Highlight) => void;
}

/**
 * The working cat of each policy: the selected member in front of its basket,
 * or the white DIRECT cat. Name tag above with signal bars and latency.
 * Sleeps (closed eyes, "z") when it carries nothing.
 */
export function PolicyCats({ view, lit, focus, isRule, dragging, dropTarget, onToggle, onInspectPolicy, onHover, onUnhover, nodeLabels, draft }: Props) {
  return (
    <>
      {view.policies.map((policy) => {
        const node = policy.node;
        const failed = policy.routes.some((route) => route.failed);
        const cfg = policy.config;
        if (cfg?.kind === 'hidden') return null;
        const size = cfg?.catSize ?? MAP.catSize;
        const compact = size === CONFIG_MAP.compactCat;
        const busy = !!cfg || policy.routes.length > 0;
        const spot: Highlight = { kind: 'node', id: node.id };
        const isLit =
          !!lit &&
          ((lit.kind === 'node' && lit.id === node.id) ||
            (lit.kind === 'group' && lit.id === policy.id) ||
            (lit.kind === 'site' && view.routeBySite[lit.id]?.policy === policy.id));
        const over = dropTarget === policy.id;
        const ring = !!cfg?.auto || isLit || over || (dragging && isRule);
        return (
          <button
            key={policy.id}
            type="button"
            className={cx('mc-pcat', compact && 'is-compact', failed && 'is-unreachable', !busy && !dragging && 'is-idle')}
            style={{ left: MAP.catX - 80, top: policy.y - (cfg ? (compact ? CONFIG_MAP.compactTag : 26) + 4 + size / 2 : 62) }}
            title={nodeLabels ? `${node.name}${failed ? ' · A website on this route failed its HTTPS check' : ''}` : undefined}
            aria-pressed={focus?.kind === 'node' && focus.id === node.id}
            aria-label={cfg
              ? `${node.name}${cfg.tag ? `, ${cfg.tag}` : ''}${cfg.kind === 'unknown' ? ', unknown pick' : ''}`
              : `${node.name}${policy.id === DIRECT_ID ? '' : ` in ${policy.name}`}, ${node.latencyMs} ms`}
            draggable={!!draft && !!policy.group}
            onDragStart={draft && policy.group ? e => e.dataTransfer.setData('application/x-meow-lane', policy.id) : undefined}
            onDragOver={draft && policy.group ? e => e.preventDefault() : undefined}
            onDrop={draft && policy.group ? e => { e.preventDefault(); draft.drop(e.dataTransfer.getData('application/x-meow-lane'), policy.id); } : undefined}
            onClick={() => draft && policy.group ? draft.pick(policy.id) : cfg?.kind === 'unknown' && onInspectPolicy ? onInspectPolicy(policy.id) : onToggle(node.id)}
            onMouseEnter={() => onHover(spot)}
            onMouseLeave={() => onUnhover(spot)}
          >
            <span className={cx('mc-pcat__tag', (isLit || over) && 'is-active')} style={compact ? { height: CONFIG_MAP.compactTag } : undefined}>
              <span className="mc-display mc-pcat__name">{nodeLabels?.get(node.name) ?? node.name}</span>
              {cfg
                ? cfg.tag && <span className="mc-pcat__ms">{cfg.tag}</span>
                : <><SignalBars ms={node.latencyMs} /><span className="mc-pcat__ms">{node.latencyMs} ms</span></>}
            </span>
            <span className={cx('mc-pcat__cat', over && 'is-over')} style={compact ? { width: size, height: size } : undefined} aria-hidden="true">
              {ring && <span className={cx('mc-pcat__ring', (isLit || over) && 'is-active', cfg?.auto && 'is-candidate')} />}
              {cfg?.kind === 'flap' && <span className="mc-cat-flap"><span /></span>}
              {cfg?.kind === 'unknown' && <span className="mc-config-pick mc-pill">Unknown</span>}
              {(!cfg || cfg.kind === 'cat') && (
                <Cat fur={node.fur} size={size} whiskers blink={!cfg} collar={COAT_COLORS[node.fur].band} sleeping={!busy} />
              )}
              {!busy && <span className="mc-display mc-pcat__z">z</span>}
            </span>
          </button>
        );
      })}
    </>
  );
}
