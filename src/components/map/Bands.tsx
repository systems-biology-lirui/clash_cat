import type { CSSProperties } from 'react';
import { DIRECT_ID } from '../../data/demo';
import type { RoutingView } from '../../lib/derive';
import { bypassPath, fanPath, gateOutPath, HIDDEN_PATH, MAP, sitePath, trunkPath } from '../../lib/geometry';
import { bandOpacity, itemIsLit, routeIsLit } from '../../lib/highlight';
import { COAT_COLORS } from '../../theme';
import type { Highlight, ProxyNode } from '../../types';

/** `d` as a CSS property too, so a band morphs smoothly when its path changes. */
const morph = (d: string): CSSProperties => ({ d: `path('${d}')` });
/** DIRECT traffic is drawn dashed. */
const dashFor = (node: ProxyNode) => (node.id === DIRECT_ID ? '8 6' : undefined);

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
  const bypassD = bypass ? bypassPath(bypass.y) : HIDDEN_PATH;

  return (
    <svg className="mc-layer" width={MAP.width} height={height} viewBox={`0 0 ${MAP.width} ${height}`} aria-hidden="true">
      <g>
        {view.policies.map((policy) => {
          if (policy.basketTop === null) return null;
          const y = policy.basketTop + MAP.basketTrackY;
          return <path key={policy.id} className="mc-track" d={`M${MAP.trackLeft} ${y} L ${MAP.trackLeft + MAP.trackWidth} ${y}`} />;
        })}
      </g>

      <path className="mc-band" d={trunkPath()} stroke="#B9A8EC" strokeWidth={view.totalWidth} opacity={0.6} />
      <path
        className="mc-band"
        d={bypassD}
        style={morph(bypassD)}
        stroke={bypass ? COAT_COLORS[bypass.node.fur].band : '#B9B2CB'}
        strokeWidth={bypass ? view.totalWidth : 0}
        strokeDasharray={bypass ? dashFor(bypass.node) : undefined}
        opacity={bypass ? 0.55 : 0}
      />

      <g>
        {view.gates.map((gate) => {
          const policy = view.policyById[gate.rule.target];
          const node = policy?.node;
          const show = isRule && gate.width > 0 && !!node;
          const fan = show ? fanPath(gate.yFan, gate.y) : HIDDEN_PATH;
          const out = show ? gateOutPath(gate.y, gate.yIn) : HIDDEN_PATH;
          const shared = {
            className: 'mc-band',
            stroke: node ? COAT_COLORS[node.fur].band : '#B9B2CB',
            strokeWidth: gate.width,
            strokeDasharray: node ? dashFor(node) : undefined,
            opacity: show ? bandOpacity(anyLit, gate.routes.some((route) => routeIsLit(route, lit))) : 0,
          };
          return (
            <g key={gate.rule.id}>
              <path d={fan} style={morph(fan)} {...shared} />
              <path d={out} style={morph(out)} {...shared} />
            </g>
          );
        })}
      </g>

      <g>
        {view.items.map((item) => {
          if (item.width <= 0) return null;
          const node = view.policyById[item.policy]?.node;
          if (!node) return null;
          const d = sitePath(item.yOut, item.y);
          const dragged = !!item.route && item.route.site.id === draggedSiteId;
          return (
            <path
              key={item.key}
              className="mc-band"
              d={d}
              style={morph(d)}
              stroke={COAT_COLORS[node.fur].band}
              strokeWidth={item.width}
              strokeDasharray={dashFor(node)}
              opacity={dragged ? 0.12 : bandOpacity(anyLit, itemIsLit(item, lit))}
            />
          );
        })}
      </g>
    </svg>
  );
}
