import { useMemo, useReducer } from 'react';
import { DetailsPanel } from './components/DetailsPanel';
import { BackgroundPaws, FurFilter } from './components/Decor';
import { RoutingMap } from './components/RoutingMap';
import { RulesPanel } from './components/RulesPanel';
import { Sidebar } from './components/Sidebar';
import { StatsRow } from './components/StatsRow';
import { TopBar } from './components/TopBar';
import { NODES, SITES } from './data/demo';
import { useTicker } from './hooks/useTicker';
import { deriveRouting } from './lib/derive';
import { ENCODING } from './lib/encodings';
import { initialState, reducer } from './state/reducer';

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  useTicker(() => dispatch({ type: 'tick' }), ENCODING.live.tickMs);

  const view = useMemo(
    () =>
      deriveRouting({
        nodes: NODES,
        sites: SITES,
        baseRules: state.baseRules,
        customRules: state.customRules,
        mode: state.mode,
        globalNodeId: state.globalNodeId,
        tick: state.tick,
      }),
    [state.baseRules, state.customRules, state.mode, state.globalNodeId, state.tick],
  );

  return (
    <div className="mc-app">
      <FurFilter />
      <BackgroundPaws />
      <Sidebar nav={state.nav} onNav={(nav) => dispatch({ type: 'setNav', nav })} />
      <main className="mc-main">
        <TopBar
          mode={state.mode}
          systemProxy={state.systemProxy}
          onMode={(mode) => dispatch({ type: 'setMode', mode })}
          onToggleSystemProxy={() => dispatch({ type: 'toggleSystemProxy' })}
        />
        <StatsRow view={view} />
        <RoutingMap view={view} state={state} dispatch={dispatch} />
        <div className="mc-row">
          <RulesPanel view={view} state={state} nodes={NODES} dispatch={dispatch} />
          <DetailsPanel view={view} state={state} nodes={NODES} dispatch={dispatch} />
        </div>
      </main>
    </div>
  );
}
