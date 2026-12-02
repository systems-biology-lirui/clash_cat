import type { PointerEvent as ReactPointerEvent } from 'react';
import type { RoutingView } from '../../lib/derive';
import type { CheckStatus } from '../../lib/live/model';
import { formatRate } from '../../lib/encodings';
import { MAP } from '../../lib/geometry';
import { itemIsLit } from '../../lib/highlight';
import { COAT_COLORS } from '../../theme';
import type { Focus, Highlight, PolicyId } from '../../types';
import { cx } from '../cx';
import { SiteIcon } from '../icons';

export interface PillHandlers {
  onPin?: (host: string) => void;
  onSiteClick: (siteId: string) => void;
  onExpand: (policy: PolicyId | null) => void;
  onHover: (spot: Highlight) => void;
  onUnhover: (spot: Highlight) => void;
  onPointerDown?: (siteId: string, e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel?: () => void;
}

interface Props {
  view: RoutingView;
  lit: Highlight | null;
  focus: Focus;
  isRule: boolean;
  draggedSiteId: string | null;
  handlers: PillHandlers;
  checks?: Record<string, CheckStatus | 'checking'>;
}

/**
 * The website column. Per policy: the busiest websites, then a dashed
 * "+N more" bundle (or "Show less" when open). In Rule mode a website pill has
 * a plug on its left and can be dragged onto a basket. Each pill does a tiny
 * bounce when its kitten arrives (same cycle as the courier).
 */
export function SitePills({ view, lit, focus, isRule, draggedSiteId, handlers, checks }: Props) {
  const anyLit = lit !== null;
  return (
    <>
      {view.items.map((item) => {
        const policy = view.policyById[item.policy];
        if (!policy) return null;
        const coat = COAT_COLORS[policy.node.fur];
        const route = item.route;
        const status = route && checks && Object.hasOwn(checks, route.site.host) ? checks[route.site.host] : undefined;
        const statusLabel = status === 'unreachable' ? 'HTTPS check failed' : status === 'reachable' ? 'HTTPS reachable' : '';
        const siteId = route?.site.id ?? null;
        const isBundle = item.kind === 'bundle';
        const selected = !!siteId && focus?.kind === 'site' && focus.id === siteId;
        const dragged = !!siteId && siteId === draggedSiteId;
        const draggable = isRule && !!route;
        const courier = item.courier;

        const label = route ? route.displayLabel ?? route.site.host : isBundle ? `+${item.hidden.length} more` : 'Show less';
        const aria = route
          ? route.configLabel ?? `${route.site.host}, via ${policy.name}, ${policy.node.name}`
          : isBundle
            ? `Show ${item.hidden.length} more websites in ${policy.name}`
            : `Show fewer websites in ${policy.name}`;
        const groupSpot: Highlight = { kind: 'group', id: item.policy };
        const siteSpot: Highlight | null = siteId ? { kind: 'site', id: siteId } : null;

        return (
          <button
            key={item.key}
            type="button"
            className={cx(
              'mc-site',
              route?.displayLabel && 'mc-site--named',
              !route && 'is-bundle',
              anyLit && itemIsLit(item, lit) && 'is-lit',
              (selected || dragged) && 'is-on',
              view.replay && item.kind !== 'less' && item.width === 0 && 'is-quiet',
              route?.watched && 'is-watched',
              status === 'unreachable' && 'is-unreachable',
              draggable && 'is-draggable',
              dragged && 'is-dragging',
            )}
            style={{
              top: item.y - MAP.siteHeight / 2,
              animation:
                courier && item.width > 0
                  ? `mc-arrive ${courier.cycle.toFixed(2)}s linear -${courier.delay.toFixed(2)}s infinite`
                  : undefined,
            }}
            aria-pressed={route ? selected : undefined}
            aria-label={[aria, route?.watched && 'Watched', statusLabel].filter(Boolean).join(' · ')}
            title={route?.displayLabel ? `${route.displayLabel} · ${route.configLabel ?? route.site.host}` : route?.configLabel}
            onClick={() => {
              if (siteId) handlers.onSiteClick(siteId);
              else handlers.onExpand(isBundle ? item.policy : null);
            }}
            onDoubleClick={route && handlers.onPin ? () => handlers.onPin?.(route.site.host) : undefined}
            onPointerDown={siteId && handlers.onPointerDown ? (e) => handlers.onPointerDown?.(siteId, e) : undefined}
            onPointerMove={siteId ? handlers.onPointerMove : undefined}
            onPointerUp={siteId ? handlers.onPointerUp : undefined}
            onPointerCancel={siteId ? handlers.onPointerCancel : undefined}
            onMouseEnter={siteSpot ? () => handlers.onHover(siteSpot) : isBundle ? () => handlers.onHover(groupSpot) : undefined}
            onMouseLeave={siteSpot ? () => handlers.onUnhover(siteSpot) : isBundle ? () => handlers.onUnhover(groupSpot) : undefined}
          >
            {draggable && <span className="mc-site__plug" style={{ borderColor: coat.band }} aria-hidden="true" />}
            <span className="mc-site__icon" style={{ background: coat.soft }} aria-hidden="true">
              <SiteIcon kind={route ? route.site.kind : isBundle ? 'more' : 'less'} color={coat.ink} />
            </span>
            <span className="mc-site__host">{label}</span>
            {route?.watched && <span className="mc-live-star" title="Watched" aria-hidden="true">★</span>}
            {statusLabel && <span className="mc-live-check" title={statusLabel} aria-hidden="true">{status === 'unreachable' ? '×' : '✓'}</span>}
            {policy.config && route?.configMark && !statusLabel && <span className="mc-config-mark" aria-hidden="true">{route.configMark}</span>}
            {(!policy.config || view.replay) && item.kind !== 'less' && (view.replay || item.width > 0) && <span className="mc-site__rate">{view.replay && item.kbps === 0 ? '0 B/s' : formatRate(item.kbps)}</span>}
          </button>
        );
      })}
    </>
  );
}
