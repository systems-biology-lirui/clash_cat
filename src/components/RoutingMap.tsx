import { useEffect, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent } from 'react';
import type { RoutingView } from '../lib/derive';
import { dialerLeg, hitPolicy, MAP } from '../lib/geometry';
import { dialerEdits } from '../lib/live/presentation';
import { activeHighlight } from '../lib/highlight';
import type { Action, AppState } from '../state/reducer';
import type { Highlight, Point } from '../types';
import { MapOrigin } from './map/MapOrigin';
import { MapBands } from './map/Bands';
import { Baskets, MemberHeads } from './map/Baskets';
import { Couriers } from './map/Couriers';
import { DragPreview, MapLegend, type DragState } from './map/Legend';
import { PolicyCats } from './map/PolicyCats';
import { RuleGates } from './map/RuleGates';
import { SitePills, type PillHandlers } from './map/SitePills';

interface Props {
  auto: boolean;
  onAuto: () => void;
  view: RoutingView;
  state: AppState;
  dispatch: Dispatch<Action>;
}

interface DragSession {
  siteId: string;
  startX: number;
  startY: number;
  active: boolean;
}

/** Pointer must move this far before a press becomes a drag (otherwise it is a click). */
const DRAG_THRESHOLD_PX = 6;

/**
 * The live routing map:
 *   You -> Rules cat -> rule gates -> baskets (groups) / DIRECT -> websites
 * Band width and kitten size show traffic; kitten speed, signal bars and the
 * place on the basket rim show latency. In Rule mode a website can be dragged
 * onto a basket (or the DIRECT cat) to add a rule.
 *
 * Layer order, bottom to top: baskets, bands, couriers, laptop and Rules cat,
 * gates, policy cats, member heads, website pills, drag preview.
 */
export function RoutingMap({ view, state, dispatch, auto, onAuto }: Props) {
  const [chain, setChain] = useState<string[] | null>(null);
  const [note, setNote] = useState('');
  const add = (...lanes: string[]) => {
    const next = [...(chain ?? [])];
    for (const lane of lanes) {
      const policy = view.policyById[lane];
      if (!policy?.group) return;
      if (next.at(-1) === lane) continue;
      if (next.some(id => view.policyById[id].node.id === policy.node.id)) {
        setNote('Choose a different cat to avoid a loop.'); return;
      }
      next.push(lane);
    }
    setChain(next); setNote('');
  };
  const mapRef = useRef<HTMLDivElement>(null);
  const session = useRef<DragSession | null>(null);
  const pending = useRef<DragState | null>(null);
  const frame = useRef(0);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState<DragState | null>(null);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const isRule = state.mode === 'rule';
  const lit = activeHighlight(state.hover, state.focus, state.mode, drag !== null);
  const height = view.mapHeight;
  const draggedSiteId = drag?.siteId ?? null;
  const dropTarget = drag?.over ?? null;

  // While a pill is pressed, hovering other things must not steal the highlight.
  const onHover = (spot: Highlight) => {
    if (!session.current) dispatch({ type: 'hover', spot });
  };
  const onUnhover = (spot: Highlight) => dispatch({ type: 'unhover', spot });

  /** Client (screen) coordinates -> map coordinates, even when the page is zoomed. */
  function toMap(clientX: number, clientY: number): Point {
    const el = mapRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const kx = rect.width / MAP.width || 1;
    const ky = rect.height / height || 1;
    return { x: (clientX - rect.left) / kx, y: (clientY - rect.top) / ky };
  }

  function stopDrag() {
    session.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setDrag(null);
  }

  const handlers: PillHandlers = {
    onSiteClick: (siteId) => {
      // The browser fires a click right after a drag; ignore it.
      if (justDragged.current) return;
      dispatch({ type: 'toggleFocus', focus: { kind: 'site', id: siteId } });
    },
    onExpand: (policy) => dispatch({ type: 'setExpanded', policy }),
    onHover,
    onUnhover,
    onPointerDown: (siteId: string, e: ReactPointerEvent<HTMLButtonElement>) => {
      if (!isRule || e.button !== 0) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events in tests have no active pointer; dragging still works without capture.
      }
      session.current = { siteId, startX: e.clientX, startY: e.clientY, active: false };
    },
    onPointerMove: (e) => {
      const s = session.current;
      if (!s) return;
      if (!s.active) {
        if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < DRAG_THRESHOLD_PX) return;
        s.active = true;
        dispatch({ type: 'clearHover' });
      }
      const point = toMap(e.clientX, e.clientY);
      pending.current = { siteId: s.siteId, point, over: hitPolicy(point, view.layout) };
      if (!frame.current) {
        frame.current = requestAnimationFrame(() => {
          frame.current = 0;
          if (session.current) setDrag(pending.current);
        });
      }
    },
    onPointerUp: (e) => {
      const s = session.current;
      stopDrag();
      if (!s?.active) return;
      justDragged.current = true;
      window.setTimeout(() => {
        justDragged.current = false;
      }, 60);
      const over = hitPolicy(toMap(e.clientX, e.clientY), view.layout);
      if (over) dispatch({ type: 'reroute', siteId: s.siteId, policy: over });
    },
    onPointerCancel: stopDrag,
  };

  return (
    <section aria-label="Routing map" className="mc-card mc-map-card">
      <div className="mc-card__head">
        <h2 className="mc-display mc-h2 mc-h2--sm">Live routing</h2>
        <div className="mc-card__tools">
          <button className="mc-btn mc-btn--ghost" disabled={chain !== null} aria-pressed={auto} onClick={onAuto}>Auto demo · Proxy</button>
          <button className="mc-btn mc-btn--ghost" disabled={auto} aria-pressed={chain !== null}
            onClick={() => { setChain(chain ? null : []); setNote(''); }}>{chain ? 'Close draft' : 'Build chain'}</button>
          {state.toast && (
            <div role="status" className="mc-toast">
              <span>{state.toast.text}</span>
              <button type="button" className="mc-toast__btn" onClick={() => dispatch({ type: 'undo' })}>
                Undo
              </button>
            </div>
          )}
          {state.focus && (
            <button
              type="button"
              className="mc-btn mc-btn--ghost mc-btn--sm"
              onClick={() => dispatch({ type: 'setFocus', focus: null })}
            >
              Show all
            </button>
          )}
        </div>
      </div>

      {auto && <div className="mc-small" role="status">Simulated latency · Proxy → {view.policyById.proxy.node.name} · {view.policyById.proxy.node.latencyMs} ms</div>}
      {chain && <div className="mc-card__tools">
        <strong>Chain draft</strong>
        <span role="status">{note || chain.map(id => view.policyById[id].node.name).join(' → ') || 'Drag an entry cat onto an exit cat, or click cats in order.'}</span>
        {chain.length > 0 && <button className="mc-btn mc-btn--ghost" onClick={() => { setChain(chain.slice(0,-1)); setNote(''); }}>Undo hop</button>}
        {chain.length > 1 && <details><summary>Draft YAML</summary><pre>{dialerEdits(chain.map(id => view.policyById[id].node.name))}</pre></details>}
      </div>}
      <div className="mc-map-scroll">
        <div className="mc-map" ref={mapRef} style={{ height }}>
          <Baskets
            view={view}
            lit={lit}
            focus={state.focus}
            dropTarget={dropTarget}
            onToggle={(id) => dispatch({ type: 'toggleFocus', focus: { kind: 'group', id } })}
            onHover={onHover}
            onUnhover={onUnhover}
          />
          <MapBands view={view} lit={lit} isRule={isRule} draggedSiteId={draggedSiteId} />
          <Couriers view={view} lit={lit} draggedSiteId={draggedSiteId} />
          {chain && <svg className="mc-layer" width={MAP.width} height={height} aria-label="Draft chain">
            {chain.slice(1).map((id,i) => <path key={id} d={dialerLeg(view.policyById[chain[i]], view.policyById[id]).path}
              fill="none" stroke="var(--mc-accent)" strokeWidth="3" strokeDasharray="6 4" />)}
          </svg>}

          <MapOrigin />

          <RuleGates view={view} lit={lit} isRule={isRule} onHover={onHover} onUnhover={onUnhover} />
          <PolicyCats
            draft={chain ? { pick: id => add(id), drop: (from,to) => add(from,to) } : undefined}
            view={view}
            lit={lit}
            focus={state.focus}
            isRule={isRule}
            dragging={drag !== null}
            dropTarget={dropTarget}
            onToggle={(id) => dispatch({ type: 'toggleFocus', focus: { kind: 'node', id } })}
            onHover={onHover}
            onUnhover={onUnhover}
          />
          <MemberHeads view={view} onSelect={(groupId, nodeId) => {
            if (auto && groupId === 'proxy') onAuto();
            if (!chain) dispatch({ type: 'selectMember', groupId, nodeId });
          }} />
          <SitePills
            view={view}
            lit={lit}
            focus={state.focus}
            isRule={isRule}
            draggedSiteId={draggedSiteId}
            handlers={handlers}
          />
          {drag && <DragPreview view={view} drag={drag} />}
        </div>
      </div>

      <MapLegend isRule={isRule} />
    </section>
  );
}
