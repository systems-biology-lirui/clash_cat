import { useEffect, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent } from 'react';
import type { RoutingView } from '../lib/derive';
import { bandWidth, kittenSize, kittenSpeed, latencyTone, TONE_COLORS } from '../lib/encodings';
import {
  courierPath,
  courierPathLength,
  dragPreviewPath,
  engineToNodePath,
  MAP,
  nearestNode,
  nodeToSitePath,
  trunkPath,
} from '../lib/geometry';
import type { Action, AppState } from '../state/reducer';
import type { Point } from '../types';
import { Cat } from './Cat';
import { cx } from './cx';
import { DragIcon, LaptopIcon, ToneDotsIcon, WidthIcon } from './icons';

interface Props {
  view: RoutingView;
  state: AppState;
  dispatch: Dispatch<Action>;
}

interface DragPreview {
  siteId: string;
  point: Point;
  overNodeId: string | null;
}

interface DragSession {
  siteId: string;
  startX: number;
  startY: number;
  active: boolean;
}

/** Pointer must move this far before a press becomes a drag (otherwise it is a click). */
const DRAG_THRESHOLD_PX = 6;
/** Two kittens per website, half a trip apart. */
const COURIER_PHASES = [0, 0.5];
const TRUNK_COLOR = '#8C72E0';

/**
 * The live routing map:
 *   laptop -> rule engine cat -> node cats -> websites
 * Yarn band width and kitten size show traffic; kitten speed and colour show latency.
 * In Rule mode a website can be dragged onto a cat to create a new rule.
 */
export function RoutingMap({ view, state, dispatch }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const session = useRef<DragSession | null>(null);
  const pending = useRef<DragPreview | null>(null);
  const frame = useRef(0);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState<DragPreview | null>(null);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const isRule = state.mode === 'rule';
  const focusSite = state.focus?.kind === 'site' ? state.focus.id : null;
  const focusNode = state.focus?.kind === 'node' ? state.focus.id : null;
  const hasFocus = state.focus !== null;
  const focusSiteNodeId = focusSite ? (view.routeBySite[focusSite]?.node.id ?? null) : null;
  const dragging = drag !== null;

  const bandOpacity = (highlighted: boolean) => (!hasFocus ? 0.42 : highlighted ? 0.8 : 0.1);

  /** Client (screen) coordinates -> map coordinates, even when the page is zoomed. */
  function toMap(clientX: number, clientY: number): Point {
    const el = mapRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const kx = rect.width / MAP.width || 1;
    const ky = rect.height / MAP.height || 1;
    return { x: (clientX - rect.left) / kx, y: (clientY - rect.top) / ky };
  }

  function onPointerDown(siteId: string, e: ReactPointerEvent<HTMLButtonElement>) {
    if (!isRule || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    session.current = { siteId, startX: e.clientX, startY: e.clientY, active: false };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = session.current;
    if (!s) return;
    if (!s.active) {
      if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < DRAG_THRESHOLD_PX) return;
      s.active = true;
    }
    const point = toMap(e.clientX, e.clientY);
    pending.current = { siteId: s.siteId, point, overNodeId: nearestNode(view.loads, point) };
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        setDrag(pending.current);
      });
    }
  }

  function endDrag(e: ReactPointerEvent<HTMLButtonElement> | null) {
    const s = session.current;
    session.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setDrag(null);
    if (!s?.active || !e) return;
    // The browser fires a click after the drag; ignore it.
    justDragged.current = true;
    window.setTimeout(() => {
      justDragged.current = false;
    }, 60);
    const target = nearestNode(view.loads, toMap(e.clientX, e.clientY));
    const route = view.routeBySite[s.siteId];
    if (target && route) dispatch({ type: 'reroute', site: route.site, nodeId: target });
  }

  const dragRoute = drag ? view.routeBySite[drag.siteId] : undefined;
  const dragOver = drag?.overNodeId ? view.loadById[drag.overNodeId] : undefined;
  const dragEnd: Point | null = drag
    ? dragOver
      ? { x: dragOver.pos.x + MAP.catSize / 2, y: dragOver.pos.y }
      : { x: Math.min(MAP.width, Math.max(0, drag.point.x)), y: Math.min(MAP.height, Math.max(0, drag.point.y)) }
    : null;

  return (
    <section aria-label="Routing map" className="mc-card mc-map-card">
      <div className="mc-card__head">
        <h2 className="mc-display mc-h2">Live routing</h2>
        {hasFocus && (
          <button type="button" className="mc-btn mc-btn--ghost mc-btn--sm" onClick={() => dispatch({ type: 'setFocus', focus: null })}>
            Show all
          </button>
        )}
      </div>

      <div className="mc-map-scroll">
        <div className="mc-map" ref={mapRef}>
          {/* Yarn bands */}
          <svg className="mc-layer" width={MAP.width} height={MAP.height} viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true">
            <path className="mc-band" d={trunkPath()} stroke={TRUNK_COLOR} strokeWidth={bandWidth(view.totalKBps)} opacity={0.4} />
            {view.loads.map((load) => {
              const highlighted = focusNode ? focusNode === load.id : focusSiteNodeId ? focusSiteNodeId === load.id : true;
              const d = engineToNodePath(load.pos);
              return (
                <g key={load.id}>
                  <path className="mc-idle" d={d} stroke="#DCD3F3" strokeWidth={2} />
                  <path
                    className="mc-band"
                    d={d}
                    stroke={TONE_COLORS[latencyTone(load.node.latencyMs)].main}
                    strokeWidth={bandWidth(load.kbps)}
                    opacity={load.kbps > 0 ? bandOpacity(highlighted) : 0}
                  />
                </g>
              );
            })}
            {view.routes.map((route) => {
              const highlighted = focusSite ? focusSite === route.site.id : focusNode ? focusNode === route.node.id : true;
              const isDragged = drag?.siteId === route.site.id;
              return (
                <path
                  key={route.site.id}
                  className="mc-band"
                  d={nodeToSitePath(route.nodePos, route.y)}
                  stroke={TONE_COLORS[latencyTone(route.node.latencyMs)].main}
                  strokeWidth={bandWidth(route.kbps)}
                  opacity={isDragged ? 0.12 : bandOpacity(highlighted)}
                />
              );
            })}
          </svg>

          {/* Courier kittens: size = traffic, speed = latency */}
          {view.routes.flatMap((route) => {
            const highlighted = focusSite ? focusSite === route.site.id : focusNode ? focusNode === route.node.id : true;
            const isDragged = drag?.siteId === route.site.id;
            const opacity = isDragged ? 0.25 : !hasFocus || highlighted ? 1 : 0.2;
            const size = Math.round(kittenSize(route.kbps));
            const duration = courierPathLength(route.nodePos, route.y) / kittenSpeed(route.node.latencyMs);
            const offsetPath = `path('${courierPath(route.nodePos, route.y)}')`;
            return COURIER_PHASES.map((phase) => (
              <span key={`${route.site.id}-${phase}`} className="mc-courier-layer" style={{ opacity }} aria-hidden="true">
                <span
                  className="mc-courier"
                  style={{
                    width: size,
                    height: size,
                    offsetPath,
                    animationDuration: `${duration.toFixed(2)}s`,
                    animationDelay: `-${(duration * phase + route.index * 0.37).toFixed(2)}s`,
                  }}
                >
                  <span className="mc-courier__body">
                    <Cat fur={route.node.fur} size={size} mini style={{ width: '100%', height: '100%' }} />
                    <span className="mc-courier__yarn" />
                  </span>
                </span>
              </span>
            ));
          })}

          {/* You */}
          <div className="mc-device" style={{ left: MAP.deviceRight - MAP.deviceSize, top: MAP.centerY - MAP.deviceSize / 2 }}>
            <LaptopIcon />
          </div>
          <span className="mc-display mc-map-label" style={{ left: 0, top: MAP.centerY + 36, width: 88 }}>
            You
          </span>

          {/* Rule engine */}
          <div className="mc-engine" style={{ left: MAP.engineLeft, top: MAP.centerY - 58 }}>
            <Cat fur="lilac" size={MAP.engineSize} whiskers blush blink className="mc-breathe" />
            <span className="mc-engine__yarn" aria-hidden="true" />
          </div>
          <span className="mc-display mc-map-label" style={{ left: MAP.engineLeft - 10, top: MAP.centerY + 52, width: 120 }}>
            Rules
          </span>

          {/* Node cats */}
          {view.loads.map((load) => {
            const tone = TONE_COLORS[latencyTone(load.node.latencyMs)];
            const count = load.routes.length;
            const busy = count > 0;
            const selected = focusNode === load.id || focusSiteNodeId === load.id;
            const over = drag?.overNodeId === load.id;
            const ringOn = selected || over || dragging;
            return (
              <button
                key={load.id}
                type="button"
                className={cx('mc-node', !busy && !dragging && 'is-idle')}
                style={{ left: load.pos.x - 80, top: load.pos.y - 79 }}
                aria-pressed={focusNode === load.id}
                aria-label={`${load.node.name}, ${load.node.latencyMs} ms, ${count} ${count === 1 ? 'website' : 'websites'}`}
                onClick={() => dispatch({ type: 'clickNode', nodeId: load.id })}
              >
                <span className={cx('mc-node__tag', (selected || over) && 'is-active')}>
                  <span className="mc-display mc-node__name">{load.node.name}</span>
                  <span className="mc-node__ms" style={{ color: tone.ink }}>
                    {load.node.latencyMs} ms
                  </span>
                </span>
                <span className={cx('mc-node__cat', over && 'is-over')} aria-hidden="true">
                  {ringOn && <span className={cx('mc-node__ring', (selected || over) && 'is-active')} />}
                  <Cat fur={load.node.fur} size={MAP.catSize} whiskers blink collar={tone.main} sleeping={!busy} />
                  {!busy && <span className="mc-display mc-node__z">z</span>}
                </span>
              </button>
            );
          })}

          {/* Websites */}
          {view.routes.map((route) => {
            const selected = focusSite === route.site.id;
            const related = !selected && focusNode === route.node.id;
            const isDragged = drag?.siteId === route.site.id;
            return (
              <button
                key={route.site.id}
                type="button"
                className={cx(
                  'mc-site',
                  isRule && 'is-draggable',
                  isDragged && 'is-dragging',
                  (selected || isDragged) && 'is-selected',
                  related && 'is-related',
                )}
                style={{ top: route.y - MAP.siteHeight / 2 }}
                aria-pressed={selected}
                aria-label={`${route.site.host}, via ${route.node.name}`}
                onClick={() => {
                  if (justDragged.current) return;
                  dispatch({ type: 'toggleFocus', focus: { kind: 'site', id: route.site.id } });
                }}
                onPointerDown={(e) => onPointerDown(route.site.id, e)}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={() => endDrag(null)}
              >
                {isRule && (
                  <span
                    className="mc-site__plug"
                    style={{ borderColor: TONE_COLORS[latencyTone(route.node.latencyMs)].main }}
                    aria-hidden="true"
                  />
                )}
                <Cat fur={route.node.fur} size={24} mini />
                <span className="mc-site__host">{route.site.host}</span>
              </button>
            );
          })}

          {/* Drag preview */}
          {dragRoute && dragEnd && (
            <svg className="mc-layer" width={MAP.width} height={MAP.height} viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true">
              <path className="mc-drag" d={dragPreviewPath({ x: MAP.siteLeft, y: dragRoute.y }, dragEnd)} stroke="#5B3FB0" strokeWidth={3} />
              <circle cx={dragEnd.x} cy={dragEnd.y} r={7} fill="#5B3FB0" />
            </svg>
          )}
        </div>
      </div>

      <div className="mc-legend">
        <span className="mc-legend__item">
          <WidthIcon />
          Width &amp; kitten size = traffic
        </span>
        <span className="mc-legend__item">
          <ToneDotsIcon />
          Speed &amp; color = latency
        </span>
        {isRule && (
          <span className="mc-legend__item">
            <DragIcon />
            Drag a site onto a cat to reroute it
          </span>
        )}
      </div>
    </section>
  );
}
