import { useEffect, useRef, useState, type Dispatch } from 'react';
import type { NodeLoad, RoutingView, SiteRoute } from '../lib/derive';
import { formatRate, latencyTone, TONE_COLORS } from '../lib/encodings';
import type { Action, AppState } from '../state/reducer';
import type { Mode, ProxyNode } from '../types';
import { Cat } from './Cat';
import { cx } from './cx';

interface Props {
  view: RoutingView;
  state: AppState;
  nodes: ProxyNode[];
  dispatch: Dispatch<Action>;
}

/** Short label for "which rule sent this here", per mode. */
function routeLabel(route: SiteRoute, mode: Mode, withValue: boolean): string {
  if (mode === 'global') return 'GLOBAL';
  if (mode === 'direct') return 'DIRECT';
  if (!route.match) return '—';
  const { rule, index } = route.match;
  return `#${index + 1} ${rule.type}${withValue && rule.value ? `, ${rule.value}` : ''}`;
}

/** Right-hand panel: overview when nothing is selected, else website or cat details. */
export function DetailsPanel({ view, state, nodes, dispatch }: Props) {
  const [testing, setTesting] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const siteRoute = state.focus?.kind === 'site' ? view.routeBySite[state.focus.id] : undefined;
  const nodeLoad = state.focus?.kind === 'node' ? view.loadById[state.focus.id] : undefined;

  // Demo only: a real build would call the core's latency test here (see docs/ROADMAP.md).
  function testLatency() {
    setTesting(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTesting(false), 1400);
  }

  return (
    <aside aria-label="Details" className="mc-card mc-details">
      {siteRoute ? (
        <SiteDetails route={siteRoute} mode={state.mode} nodes={nodes} dispatch={dispatch} />
      ) : nodeLoad ? (
        <NodeDetails load={nodeLoad} mode={state.mode} dispatch={dispatch} />
      ) : (
        <Overview view={view} dispatch={dispatch} />
      )}

      <div className="mc-details__actions">
        <button type="button" className="mc-btn mc-btn--primary" onClick={testLatency}>
          {testing ? 'Testing…' : 'Test latency'}
        </button>
        <button type="button" className="mc-btn mc-btn--ghost" onClick={() => dispatch({ type: 'resetRules' })}>
          Reset rules
        </button>
      </div>
    </aside>
  );
}

function Overview({ view, dispatch }: { view: RoutingView; dispatch: Dispatch<Action> }) {
  const max = Math.max(0, ...view.loads.map((load) => load.kbps));
  return (
    <div className="mc-stack">
      <h2 className="mc-display mc-h2">Traffic by cat</h2>
      {view.loads.map((load) => {
        const tone = TONE_COLORS[latencyTone(load.node.latencyMs)];
        const pct = max > 0 ? Math.max(load.kbps > 0 ? 4 : 0, Math.round((100 * load.kbps) / max)) : 0;
        const traffic = load.kbps > 0 ? formatRate(load.kbps) : 'Napping';
        return (
          <button
            key={load.id}
            type="button"
            className="mc-list-btn"
            aria-label={`${load.node.name}, ${traffic}`}
            onClick={() => dispatch({ type: 'setFocus', focus: { kind: 'node', id: load.id } })}
          >
            <Cat fur={load.node.fur} size={30} mini sleeping={load.kbps === 0} />
            <span className="mc-bar-row">
              <span className="mc-bar-row__top">
                <span className="mc-bar-row__name">{load.node.name}</span>
                <span className="mc-bar-row__value">{traffic}</span>
              </span>
              <span className="mc-bar">
                <span className="mc-bar__fill" style={{ width: `${pct}%`, background: tone.main }} />
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SiteDetails({
  route,
  mode,
  nodes,
  dispatch,
}: {
  route: SiteRoute;
  mode: Mode;
  nodes: ProxyNode[];
  dispatch: Dispatch<Action>;
}) {
  const isRule = mode === 'rule';
  return (
    <div className="mc-stack mc-stack--lg">
      <div className="mc-details__head">
        <span className="mc-display mc-avatar" aria-hidden="true">
          {route.site.host.charAt(0).toUpperCase()}
        </span>
        <div className="mc-details__title">
          <span className="mc-eyebrow">Website</span>
          <span className="mc-display mc-details__name">{route.site.host}</span>
        </div>
      </div>

      <div className="mc-tiles">
        <div className="mc-tile mc-tile--wide">
          <span className="mc-tile__label">Rule</span>
          <span className="mc-tile__mono">{routeLabel(route, mode, true)}</span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Traffic</span>
          <span className="mc-display mc-tile__value">{formatRate(route.kbps)}</span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Latency</span>
          <span className="mc-display mc-tile__value">{route.node.latencyMs} ms</span>
        </div>
      </div>

      <div className="mc-stack">
        <span className="mc-subhead">Route via</span>
        <div role="group" aria-label="Route via" className="mc-picks">
          {nodes.map((node) => {
            const on = node.id === route.node.id;
            return (
              <button
                key={node.id}
                type="button"
                className={cx('mc-pick', on && 'is-on')}
                aria-pressed={on}
                aria-label={`Route via ${node.name}`}
                disabled={!isRule}
                onClick={() => dispatch({ type: 'reroute', site: route.site, nodeId: node.id })}
              >
                <Cat fur={node.fur} size={30} mini />
              </button>
            );
          })}
        </div>
        <span className="mc-strong">{route.node.name}</span>
      </div>
    </div>
  );
}

function NodeDetails({ load, mode, dispatch }: { load: NodeLoad; mode: Mode; dispatch: Dispatch<Action> }) {
  const tone = TONE_COLORS[latencyTone(load.node.latencyMs)];
  const count = load.routes.length;
  return (
    <div className="mc-stack mc-stack--lg">
      <div className="mc-details__head">
        <Cat fur={load.node.fur} size={60} blink collar={tone.main} sleeping={count === 0} />
        <div className="mc-details__title">
          <span className="mc-display mc-details__name">{load.node.name}</span>
          <span className="mc-small mc-muted mc-bold">{load.node.breed}</span>
        </div>
      </div>

      <div className="mc-tiles">
        <div className="mc-tile">
          <span className="mc-tile__label">Latency</span>
          <span className="mc-display mc-tile__value">{load.node.latencyMs} ms</span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Traffic</span>
          <span className="mc-display mc-tile__value">{formatRate(load.kbps)}</span>
        </div>
      </div>

      <div className="mc-stack">
        <span className="mc-subhead">{count === 1 ? '1 website' : `${count} websites`}</span>
        {count === 0 && <p className="mc-empty">Napping. No websites right now.</p>}
        {load.routes.map((route) => (
          <button
            key={route.site.id}
            type="button"
            className="mc-list-btn"
            onClick={() => dispatch({ type: 'setFocus', focus: { kind: 'site', id: route.site.id } })}
          >
            <span className="mc-list-btn__text">
              <span className="mc-list-btn__title">{route.site.host}</span>
              <span className="mc-list-btn__meta">{routeLabel(route, mode, false)}</span>
            </span>
            <span className="mc-list-btn__value">{formatRate(route.kbps)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
