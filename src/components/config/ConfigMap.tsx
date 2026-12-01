import type { ReactNode } from 'react';
import type { RoutingView } from '../../lib/derive';
import { bypassTrip, gateTrip } from '../../lib/geometry';
import { sameHighlight } from '../../lib/highlight';
import type { Focus, Highlight, PolicyId } from '../../types';
import { Cat } from '../Cat';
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
  children: ReactNode;
}

export function ConfigMap({ view, selected, hover, flight, onHover, onSelect, onGate, onSite, onExpand, children }: Props) {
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
    <section className="mc-card mc-map-card mc-config-map" aria-label="Config routing map">
      {children}
      <div className="mc-map-scroll" tabIndex={0} aria-label="Scrollable config map">
        <div className="mc-map" style={{ height: view.mapHeight }}>
          <Baskets view={view} lit={lit} focus={focus} dropTarget={null}
            onToggle={(id) => onSelect({ kind: 'group', id })} onHover={onHover} onUnhover={leave} />
          <MapBands view={view} lit={lit} isRule={isRule} draggedSiteId={null} />
          {trip && policy && flight && (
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
          <PolicyCats view={view} lit={lit} focus={focus} isRule={isRule} dragging={false} dropTarget={null}
            onToggle={(id) => onSelect({ kind: 'node', id })} onInspectPolicy={(id) => onSelect({ kind: 'group', id })}
            onHover={onHover} onUnhover={leave} />
          <MemberHeads view={view} onInspect={onSelect} />
          <SitePills view={view} lit={lit} focus={focus} isRule={false} draggedSiteId={null}
            handlers={{ onSiteClick: onSite, onExpand, onHover, onUnhover: leave }} />
        </div>
      </div>
      <div className="mc-legend">
        <span className="mc-legend__item">Dashed = direct</span>
        <span className="mc-legend__item">Dotted = reject</span>
        <span className="mc-legend__item">≈ Likely match</span>
        <span className="mc-legend__item">? Uncertain route</span>
      </div>
    </section>
  );
}
