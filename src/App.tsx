import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ConfigPreview } from './components/ConfigPreview';
import { DetailsPanel } from './components/DetailsPanel';
import { BackgroundPaws, FurFilter } from './components/Decor';
import { RoutingMap } from './components/RoutingMap';
import { RulesPanel } from './components/RulesPanel';
import { Sidebar } from './components/Sidebar';
import { StatsRow } from './components/StatsRow';
import { TopBar } from './components/TopBar';
import { GROUPS, NODES, SITES } from './data/demo';
import { useTicker } from './hooks/useTicker';
import { parseClashConfig, type ClashConfig } from './lib/clashConfig';
import { deriveRouting } from './lib/derive';
import { ENCODING } from './lib/encodings';
import { initialState, reducer } from './state/reducer';

/** How long "Rule added · Undo" stays. */
const TOAST_MS = 6000;
/** Demo latency test duration. */
const TESTING_MS = 1400;

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [profile, setProfile] = useState<{ id: number; name: string; config: ClashConfig } | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useTicker(() => {
    if (!profile) dispatch({ type: 'tick' });
  }, ENCODING.live.tickMs);

  async function openConfig(file: File) {
    const id = ++request.current;
    setError('');
    try {
      const config = parseClashConfig(await file.text());
      if (id === request.current) setProfile({ id, name: file.name, config });
    } catch {
      if (id === request.current) setError('Could not open this Clash YAML file.');
    }
  }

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
    <div className={profile ? 'mc-app mc-app--config' : 'mc-app'}>
      <FurFilter />
      <BackgroundPaws />
      <Sidebar nav={state.nav} showProfile={!profile} onNav={(nav) => dispatch({ type: 'setNav', nav })} />
      <main className="mc-main">
        <TopBar
          mode={state.mode}
          systemProxy={state.systemProxy}
          configPreview={profile !== null}
          onMode={(mode) => dispatch({ type: 'setMode', mode })}
          onToggleSystemProxy={() => dispatch({ type: 'toggleSystemProxy' })}
        >
          {profile && (
            <button type="button" className="mc-btn mc-btn--ghost" onClick={() => {
              request.current++;
              setProfile(null);
              setError('');
            }}>
              Back to demo
            </button>
          )}
          <button type="button" className="mc-btn mc-btn--primary" onClick={() => fileInput.current?.click()}>
            Open config
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".yaml,.yml"
            aria-label="Clash config file"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void openConfig(file);
            }}
          />
        </TopBar>
        {error && <p className="mc-config-error" role="alert">{error}</p>}
        {profile ? <ConfigPreview key={profile.id} name={profile.name} config={profile.config} /> : (
          <>
            <StatsRow view={view} />
            <RoutingMap view={view} state={state} dispatch={dispatch} />
            <div className="mc-row">
              <RulesPanel view={view} state={state} dispatch={dispatch} />
              <DetailsPanel view={view} state={state} dispatch={dispatch} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
