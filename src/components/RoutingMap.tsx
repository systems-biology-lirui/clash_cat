import { useEffect, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent } from 'react';
import type { RoutingView } from '../lib/derive';
import { hitPolicy, MAP } from '../lib/geometry';
import { activeHighlight } from '../lib/highlight';
import type { Action, AppState } from '../state/reducer';
import type { Highlight, Point } from '../types';
import { Cat } from './Cat';
import { LaptopCat } from './icons';
import { MapBands } from './map/Bands';
import { Baskets, MemberHeads } from './map/Baskets';
import { Couriers } from './map/Couriers';
import { DragPreview, MapLegend, type DragState } from './map/Legend';
import { PolicyCats } from './map/PolicyCats';
import { RuleGates } from './map/RuleGates';
import { SitePills, type PillHandlers } from './map/SitePills';

interface Props {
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
export function RoutingMap({ view, state, dispatch }: Props) {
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

          <div className="mc-laptop" style={{ left: MAP.laptopLeft, top: MAP.centerY - MAP.laptopHeight / 2 }} aria-hidden="true">
            <LaptopCat />
          </div>
          <span className="mc-display mc-map-label" style={{ left: 0, top: MAP.centerY + 32, width: 88 }}>
            You
          </span>

          <div className="mc-rulecat" style={{ left: MAP.ruleCatLeft, top: MAP.centerY - 46 }} aria-hidden="true">
            <Cat fur="lilac" size={MAP.ruleCatSize} whiskers blush glasses blink className="mc-breathe" />
            <span className="mc-rulecat__yarn" />
          </div>
          <span className="mc-display mc-map-label" style={{ left: MAP.ruleCatLeft - 20, top: MAP.centerY + 42, width: 120 }}>
            Rules
          </span>

          <RuleGates view={view} lit={lit} isRule={isRule} onHover={onHover} onUnhover={onUnhover} />
          <PolicyCats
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
          <MemberHeads view={view} onSelect={(groupId, nodeId) => dispatch({ type: 'selectMember', groupId, nodeId })} />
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
