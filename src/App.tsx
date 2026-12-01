import { useEffect, useMemo, useReducer } from 'react';
import { DetailsPanel } from './components/DetailsPanel';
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

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  useTicker(() => {
    if (state.nav !== 'config') dispatch({ type: 'tick' });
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
        nodes: NODES,
        groups: GROUPS,
        sites: SITES,
        baseRules: state.baseRules,
        customRules: state.customRules,
        selected: state.selected,
        mode: state.mode,
        expanded: state.expanded,
        tick: state.tick,
      }),
    [state.baseRules, state.customRules, state.selected, state.mode, state.expanded, state.tick],
  );

  return (
    <div className="mc-app">
      <FurFilter />
      <BackgroundPaws />
      <Sidebar nav={state.nav} onNav={(nav) => dispatch({ type: 'setNav', nav })} />
      <main className="mc-main">
        {state.nav === 'config' ? <ConfigPage /> : <>
        <TopBar
          mode={state.mode}
          systemProxy={state.systemProxy}
          onMode={(mode) => dispatch({ type: 'setMode', mode })}
          onToggleSystemProxy={() => dispatch({ type: 'toggleSystemProxy' })}
        />
        <StatsRow view={view} />
        <RoutingMap view={view} state={state} dispatch={dispatch} />
        <div className="mc-row">
          <RulesPanel view={view} state={state} dispatch={dispatch} />
          <DetailsPanel view={view} state={state} dispatch={dispatch} />
        </div>
        </>}
      </main>
    </div>
  );
}
