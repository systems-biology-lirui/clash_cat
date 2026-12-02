import { Fragment, type ReactNode } from 'react';
import type { RoutingView } from '../../lib/derive';
import { MAP, bypassTrip, dialerPosition, dialerPositions, gateTrip } from '../../lib/geometry';
import { sameHighlight } from '../../lib/highlight';
import type { Focus, Highlight, PolicyId } from '../../types';
import type { CheckStatus } from '../../lib/live/model';
import type { dialerChain } from '../../lib/config/replay';
import { Cat } from '../Cat';
import { Couriers } from '../map/Couriers';
import { MapBands } from '../map/Bands';
import { Baskets, MemberHeads } from '../map/Baskets';
import { MapOrigin } from '../map/MapOrigin';
import { PolicyCats } from '../map/PolicyCats';
import { RuleGates } from '../map/RuleGates';
import { SitePills } from '../map/SitePills';

interface Props {
  view: RoutingView;
  selected: Highlight | null;
  hover: Highlight | null;
  flight: { host: string; id: number } | null;
  onHover: (spot: Highlight | null) => void;
  onSelect: (spot: Highlight) => void;
  onGate: (id: string) => void;
  onSite: (host: string) => void;
  onExpand: (policy: PolicyId | null) => void;
  chains?: Map<PolicyId, ReturnType<typeof dialerChain>>;
  live?: boolean;
  nodeLabels?: ReadonlyMap<string, string>;
  siteChecks?: Record<string, CheckStatus | 'checking'>;
  children: ReactNode;
}

export function ConfigMap({ view, selected, hover, flight, onHover, onSelect, onGate, onSite, onExpand, chains, live, siteChecks, nodeLabels, children }: Props) {
  const lit = hover ?? selected;
  const focus: Focus = selected && selected.kind !== 'rule' ? { kind: selected.kind, id: selected.id } : null;
  const isRule = !view.bypass;
  const leave = (spot: Highlight) => { if (sameHighlight(hover, spot)) onHover(null); };
  const item = flight && view.items.find((item) => item.route?.site.id === flight.host);
  const policy = item ? view.policyById[item.policy] : undefined;
  const gate = item && item.route?.match && view.gates.find((gate) => gate.rule.id === item.route?.match?.rule.id);
  const trip = item && policy && item.width > 0
    ? gate ? gateTrip(gate.yFan, gate.y, policy.y, item.yOut, item.y)
      : view.bypass ? bypassTrip(policy.y, item.yOut, item.y) : null
    : null;
  return (
    <section className="mc-card mc-map-card mc-config-map" aria-label={live ? 'Live routing map' : 'Config routing map'}>
      {children}
      <div className="mc-map-scroll" tabIndex={0} aria-label={live ? 'Scrollable live map' : 'Scrollable config map'}>
        <div className="mc-map" style={{ height: view.mapHeight }}>
          <Baskets view={view} lit={lit} focus={focus} dropTarget={null}
            onToggle={(id) => onSelect({ kind: 'group', id })} onHover={onHover} onUnhover={leave} />
          <MapBands view={view} lit={lit} isRule={isRule} draggedSiteId={null} />
          {live && <svg className="mc-layer mc-failed-traces" width={MAP.width} height={view.mapHeight} aria-hidden="true">
            {view.items.map((item) => {
              const route = item.route;
              const target = route?.failed && view.policyById[route.policy];
              if (!target || target.config?.kind === 'hidden') return null;
              const gate = route.match && view.gates.find(({ rule }) => rule.id === route.match?.rule.id);
              const branch = gate && gate.branches?.find(({ target }) => target === item.policy);
              const trace = gate
                ? gateTrip(gate.yFan, gate.y, branch?.y ?? target.y, item.yOut, item.y, target.config?.catSize)
                : bypassTrip(target.y, item.yOut, item.y, target.config?.catSize);
              return <path key={item.key} d={trace.path} />;
            })}
          </svg>}
          {chains && [...chains].map(([id, hops]) => {
            const target = view.policyById[id];
            if (!hops.length || !target || (view.replay && !live && target.kbps <= 0)) return null;
            const incoming = view.gates.find((gate) => view.replay
              ? gate.branches?.some((branch) => branch.target === id && (branch.width > 0 || live))
              : gate.config?.targets.includes(id) && gate.routes.some((route) => route.policy === id));
            const branch = incoming?.branches?.find((branch) => branch.target === id);
            const ordered = [...hops].reverse();
            // Long chains fit in the lane with their full order still available in Details.
            const visible = ordered.length <= 5 ? ordered : [{ name: `+${ordered.length - 4} hops`, auto: false, fur: undefined }, ...ordered.slice(-4)];
            const positions = dialerPositions(visible.length);
            const points = positions.map((x) => ({
              x, y: dialerPosition(incoming?.y, branch?.y ?? target.y, target.config?.catSize, x),
            }));
            const exit = { x: MAP.catX, y: target.y };
            const links = [...points, exit].map(({ x, y }) => `${x},${y}`).join(' ');
            return <Fragment key={id}>
              <svg className="mc-layer mc-dialer-links" width={MAP.width} height={view.mapHeight} aria-hidden="true">
                <polyline points={links} />
              </svg>
              {visible.map((hop, i) => {
                const { x, y } = points[i];
                const label = `via ${hop.name}${hop.auto ? ' (auto)' : ''}`;
                return <span key={i} className={`mc-replay-hop${hop.auto || !hop.fur ? ' is-automatic' : ''}`}
                  style={{ left: x, top: y }} role="img" title={label} aria-label={label}>
                  {hop.fur ? <Cat fur={hop.fur} size={24} mini /> : hop.name.startsWith('+') ? hop.name.split(' ')[0] : '?'}
                </span>;
              })}
            </Fragment>;
          })}
          {view.replay && <Couriers view={view} lit={lit} draggedSiteId={null} />}
          {trip && policy && flight && !view.replay && (
            <span className="mc-courier-layer mc-config-courier" key={flight.id} style={{ height: view.mapHeight }} aria-hidden="true">
              <span className="mc-courier" style={{ width: 20, height: 20, offsetPath: `path('${trip.path}')` }}>
                <span className="mc-courier__body">
                  <Cat fur={policy.node.fur} size={20} mini />
                  <span className="mc-courier__yarn" />
                </span>
              </span>
            </span>
          )}
          <MapOrigin />
          <RuleGates view={view} lit={lit} isRule={isRule} onHover={onHover} onUnhover={leave} onSelect={onGate} />
          <PolicyCats view={view} nodeLabels={nodeLabels} lit={lit} focus={focus} isRule={isRule} dragging={false} dropTarget={null}
            onToggle={(id) => onSelect({ kind: 'node', id })} onInspectPolicy={(id) => onSelect({ kind: 'group', id })}
            onHover={onHover} onUnhover={leave} />
          <MemberHeads view={view} onInspect={onSelect} />
          <SitePills view={view} lit={lit} focus={focus} isRule={false} draggedSiteId={null} checks={siteChecks}
            handlers={{ onSiteClick: onSite, onExpand, onHover, onUnhover: leave }} />
        </div>
      </div>
      <div className="mc-legend">
        <span className="mc-legend__item">Dashed = direct</span>
        <span className="mc-legend__item">Dotted = reject</span>
        <span className="mc-legend__item">≈ Likely match</span>
        <span className="mc-legend__item">? Uncertain route</span>
        {live && <span className="mc-legend__item">Star = watched · × = HTTPS check failed</span>}
        {chains && [...chains.values()].some((hops) => hops.length > 0) &&
          <span className="mc-legend__item">Follow the small cats from left to right</span>}
        {view.replay && <span className="mc-legend__item">{live ? 'Fixed courier speed' : 'Speed: not recorded'}</span>}
      </div>
    </section>
  );
}
