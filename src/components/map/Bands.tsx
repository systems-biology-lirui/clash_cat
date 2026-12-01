import type { CSSProperties } from 'react';
import { DIRECT_ID } from '../../data/demo';
import type { PolicyView, RoutingView } from '../../lib/derive';
import { bypassPath, fanPath, gateOutPath, HIDDEN_PATH, MAP, sitePath, trunkPath } from '../../lib/geometry';
import { bandOpacity, itemIsLit, routeIsLit } from '../../lib/highlight';
import { COAT_COLORS } from '../../theme';
import type { Highlight } from '../../types';

/** `d` as a CSS property too, so a band morphs smoothly when its path changes. */
const morph = (d: string): CSSProperties => ({ d: `path('${d}')` });
const isFlap = (policy: PolicyView) => policy.config?.kind === 'flap';
const strokeFor = (policy: PolicyView) => isFlap(policy) ? 'var(--mc-wicker-ink)' : COAT_COLORS[policy.node.fur].band;
const dashFor = (policy: PolicyView) => {
  if (isFlap(policy)) return '2 6';
  return (policy.config ? policy.id : policy.node.id) === DIRECT_ID ? '8 6' : undefined;
};
const bandClass = (policy?: PolicyView) => policy && isFlap(policy) ? 'mc-band is-reject' : 'mc-band';

interface Props {
  view: RoutingView;
  lit: Highlight | null;
  isRule: boolean;
  draggedSiteId: string | null;
}

/**
 * Every yarn band, in one SVG layer:
 * basket tracks, trunk, bypass (Global / Direct), Rules cat -> gate -> cat, cat -> website.
 * Bands are stacked so they add up: a cat's outgoing bands are exactly as wide as its incoming ones.
 */
export function MapBands({ view, lit, isRule, draggedSiteId }: Props) {
  const anyLit = lit !== null;
  const height = view.mapHeight;
  const bypass = view.bypass;
  const bypassD = bypass ? bypassPath(bypass.y, bypass.config?.catSize) : HIDDEN_PATH;

  return (
    <svg className="mc-layer" width={MAP.width} height={height} viewBox={`0 0 ${MAP.width} ${height}`} aria-hidden="true">
      <g>
        {view.policies.map((policy) => {
          if (policy.basketTop === null) return null;
          const height = policy.config?.height ?? MAP.basketHeight;
          const y = policy.basketTop + height - (MAP.basketHeight - MAP.basketTrackY);
          return <path key={policy.id} className="mc-track" d={`M${MAP.trackLeft} ${y} L ${MAP.trackLeft + MAP.trackWidth} ${y}`} />;
        })}
      </g>

      <path className="mc-band" d={trunkPath()} stroke="#B9A8EC" strokeWidth={view.totalWidth} opacity={0.6} />
      <path
        className="mc-band"
        d={bypassD}
        style={morph(bypassD)}
        stroke={bypass ? strokeFor(bypass) : '#B9B2CB'}
        strokeWidth={bypass ? view.totalWidth : 0}
        strokeDasharray={bypass ? dashFor(bypass) : undefined}
        opacity={bypass?.config ? bandOpacity(anyLit, bypass.routes.some((route) => routeIsLit(route, lit))) : bypass ? 0.55 : 0}
      />

      {view.unassigned?.map(({ policy, width }) => (
        <path key={policy.id} className="mc-band" d={bypassPath(policy.y, policy.config?.catSize)}
          stroke={strokeFor(policy)} strokeDasharray="2 6" strokeWidth={width} opacity={0.55} />
      ))}

      <g>
        {view.gates.map((gate) => {
          const policy = view.policyById[gate.rule.target];
          const node = policy?.node;
          const show = isRule && (view.replay || gate.width > 0) && !!(node || gate.config);
          const fan = show ? fanPath(gate.yFan, gate.y) : HIDDEN_PATH;
          const out = show ? gateOutPath(gate.y, gate.yIn) : HIDDEN_PATH;
          const shared = {
            className: bandClass(policy),
            stroke: policy ? strokeFor(policy) : '#B9B2CB',
            strokeWidth: gate.width,
            strokeDasharray: policy ? dashFor(policy) : undefined,
            opacity: show ? bandOpacity(anyLit, gate.routes.some((route) => routeIsLit(route, lit)) ||
              (lit?.kind === 'rule' && lit.id === gate.rule.id) ||
              (lit?.kind === 'group' && !!gate.config?.targets.includes(lit.id))) : 0,
          };
          return (
            <g key={gate.rule.id}>
              <path d={fan} style={morph(fan)} {...shared} />
              {gate.branches ? gate.branches.map(({ target: id, width, y }) => {
                const target = view.policyById[id];
                if (!target || !show) return null;
                const d = gateOutPath(gate.y, y, target.config?.catSize);
                return <path key={id} d={d} style={morph(d)} {...shared}
                  className={bandClass(target)} stroke={strokeFor(target)} strokeDasharray={dashFor(target)} strokeWidth={width} />;
              }) : gate.config ? gate.config.targets.map((id) => {
                const target = view.policyById[id];
                if (!target || !show) return null;
                const d = gateOutPath(gate.y, target.y, target.config?.catSize);
                return <path key={id} d={d} style={morph(d)} {...shared}
                  className={bandClass(target)} stroke={strokeFor(target)} strokeDasharray={dashFor(target)} />;
              }) : <path d={out} style={morph(out)} {...shared} />}
            </g>
          );
        })}
      </g>

      <g>
        {view.items.map((item) => {
          if (item.kind === 'less' || (!view.replay && item.width <= 0)) return null;
          const policy = view.policyById[item.policy];
          if (!policy) return null;
          const d = sitePath(item.yOut, item.y, policy.config?.catSize);
          const dragged = !!item.route && item.route.site.id === draggedSiteId;
          return (
            <path
              key={item.key}
              className={bandClass(policy)}
              d={d}
              style={morph(d)}
              stroke={strokeFor(policy)}
              strokeWidth={item.width}
              strokeDasharray={dashFor(policy)}
              opacity={dragged ? 0.12 : bandOpacity(anyLit, itemIsLit(item, lit))}
            />
          );
        })}
      </g>
    </svg>
  );
}
