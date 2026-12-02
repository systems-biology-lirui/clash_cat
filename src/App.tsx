import { useEffect, useMemo, useReducer, useState } from 'react';
import { DetailsPanel } from './components/DetailsPanel';
import { LivePage } from './components/live/LivePage';
import { ConfigPage } from './components/config/ConfigPage';
import { BackgroundPaws, FurFilter } from './components/Decor';
import { RoutingMap } from './components/RoutingMap';
import { RulesPanel } from './components/RulesPanel';
import { Sidebar } from './components/Sidebar';
import { StatsRow } from './components/StatsRow';
import { TopBar } from './components/TopBar';
import { GROUPS, NODES, SITES } from './data/demo';
import { useTicker } from './hooks/useTicker';
import { deriveRouting } from './lib/derive';
import { ENCODING } from './lib/encodings';
import { initialState, reducer } from './state/reducer';

/** How long "Rule added · Undo" stays. */
const TOAST_MS = 6000;
/** Demo latency test duration. */
const TESTING_MS = 1400;

function startState() {
  // The local launcher serves the same HTML as the offline preview.
  if (typeof window !== 'undefined') {
    const query = new URLSearchParams(window.location.search);
    if (query.has('routing')) return { ...initialState, nav: 'routing' as const };
    if (query.has('live') && window.location.hostname === '127.0.0.1') return { ...initialState, nav: 'live' as const };
  }
  return initialState;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState, startState);
  const [auto, setAuto] = useState(false);
  const nodes = useMemo(() => {
    if (!auto) return NODES;
    const members = GROUPS.find(group => group.id === 'proxy')!.members;
    const fastest = members[Math.floor(state.tick / 3) % members.length];
    return NODES.map(node => node.id === fastest ? { ...node, latencyMs: 18 } : node);
  }, [auto, state.tick]);
  const selected = useMemo(() => {
    if (!auto) return state.selected;
    const members = GROUPS.find(group => group.id === 'proxy')!.members;
    const fastest = nodes.filter(node => members.includes(node.id)).sort((a,b) => a.latencyMs - b.latencyMs)[0];
    return { ...state.selected, proxy: fastest.id };
  }, [auto, nodes, state.selected]);
  useTicker(() => {
    if (state.nav !== 'config' && state.nav !== 'live') dispatch({ type: 'tick' });
  }, ENCODING.live.tickMs);

  useEffect(() => {
    if (!state.toast) return;
    const id = state.toast.id;
    const timer = window.setTimeout(() => dispatch({ type: 'dismissToast', id }), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [state.toast]);

  useEffect(() => {
    if (!state.testing) return;
    const timer = window.setTimeout(() => dispatch({ type: 'setTesting', testing: false }), TESTING_MS);
    return () => window.clearTimeout(timer);
  }, [state.testing]);

  const view = useMemo(
    () =>
      deriveRouting({
        nodes,
        groups: GROUPS,
        sites: SITES,
        baseRules: state.baseRules,
        customRules: state.customRules,
        selected,
        mode: state.mode,
        expanded: state.expanded,
        tick: state.tick,
      }),
    [nodes, state.baseRules, state.customRules, selected, state.mode, state.expanded, state.tick],
  );

  return (
    <div className="mc-app">
      <FurFilter />
      <BackgroundPaws />
      <Sidebar nav={state.nav} onNav={(nav) => dispatch({ type: 'setNav', nav })} />
      <main className="mc-main">
        {state.nav === 'live' ? <LivePage /> : state.nav === 'config' ? <ConfigPage /> : <>
        <TopBar
          mode={state.mode}
          systemProxy={state.systemProxy}
          onMode={(mode) => dispatch({ type: 'setMode', mode })}
          onToggleSystemProxy={() => dispatch({ type: 'toggleSystemProxy' })}
        />
        <StatsRow view={view} />
        <RoutingMap view={view} state={{...state, selected}} dispatch={dispatch} auto={auto} onAuto={() => setAuto(!auto)} />
        <div className="mc-row">
          <RulesPanel view={view} state={state} dispatch={dispatch} />
          <DetailsPanel view={view} state={{...state, selected}} dispatch={dispatch} />
        </div>
        </>}
      </main>
    </div>
  );
}
