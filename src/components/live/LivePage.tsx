import { useEffect, useMemo, useRef, useState } from 'react';
import type { Highlight, PolicyId } from '../../types';
import { liveMap, localApi, watchedDomain, type CheckStatus, type CoreSnapshot } from '../../lib/live/model';
import { formatRate } from '../../lib/encodings';
import { ConfigMap } from '../config/ConfigMap';

const WATCH_KEY = 'meow-watched-sites';
const EMPTY: CoreSnapshot = { time: 0, connections: [], proxies: {}, rules: [], mode: '' };
const onlyLocal = () => typeof window !== 'undefined' && window.location.hostname === '127.0.0.1';

function readWatchlist(): string[] {
  if (!onlyLocal()) return [];
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(WATCH_KEY) ?? '[]');
    return Array.isArray(list) ? [...new Set(list.filter((host): host is string =>
      typeof host === 'string' && host === watchedDomain(host)))] : [];
  } catch {
    return [];
  }
}

function useController() {
  const [state, setState] = useState<{ current: CoreSnapshot; previous: CoreSnapshot | null } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!onlyLocal()) return;
    const lifetime = new AbortController();
    let timer: number;
    let metadata = EMPTY;
    let refreshed = -Infinity;
    async function poll() {
      try {
        const { signal } = lifetime;
        const started = Date.now();
        if (started - refreshed > 12000) {
          const [proxies, rules, config] = await Promise.all([
            localApi<{ proxies: CoreSnapshot['proxies'] }>('proxies', signal),
            localApi<{ rules: CoreSnapshot['rules'] }>('rules', signal),
            localApi<{ mode: string }>('configs', signal),
          ]);
          metadata = { ...EMPTY, proxies: proxies.proxies ?? {}, rules: rules.rules ?? [], mode: config.mode ?? '' };
          refreshed = started;
        }
        const { connections } = await localApi<{ connections: CoreSnapshot['connections'] | null }>('connections', signal);
        if (signal.aborted) return;
        const current = { ...metadata, time: Date.now(), connections: connections ?? [] };
        setState((last) => ({ current, previous: last?.current ?? null }));
        setError('');
      } catch (cause) {
        if (!lifetime.signal.aborted) setError(cause instanceof Error ? cause.message : 'Controller unavailable.');
      } finally {
        if (!lifetime.signal.aborted) timer = window.setTimeout(poll, 2000);
      }
    }
    void poll();
    return () => { lifetime.abort(); window.clearTimeout(timer); };
  }, []);
  return { state, error };
}

const statusText = {
  reachable: 'Reachable',
  unreachable: 'Unreachable',
  'proxy-unavailable': 'Local proxy unavailable',
  checking: 'Checking…',
} as const;

export function LivePage() {
  const { state, error } = useController();
  const [watch, setWatch] = useState(readWatchlist);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState(false);
  const [expanded, setExpanded] = useState<PolicyId | null>(null);
  const [selected, setSelected] = useState<Highlight | null>(null);
  const [hover, setHover] = useState<Highlight | null>(null);
  const [checks, setChecks] = useState<Record<string, CheckStatus | 'checking'>>({});
  const inFlight = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const pending = inFlight.current;
    return () => { for (const request of pending.values()) request.abort(); pending.clear(); };
  }, []);

  const map = useMemo(() => liveMap(state?.current ?? EMPTY, state?.previous ?? null, watch, expanded),
    [state, watch, expanded]);
  const site = selected?.kind === 'site' ? map.entries.get(selected.id) : undefined;
  const selectedPolicy = selected?.kind === 'group' ? map.view.policyById[selected.id] :
    selected?.kind === 'node' ? map.view.policies.find((policy) => policy.node.id === selected.id) :
      site?.target ? map.view.policyById[map.view.routeBySite[selected?.id ?? '']?.policy] : undefined;
  const hops = selectedPolicy ? map.chains.get(selectedPolicy.id) ?? [] : [];
  const gate = selected?.kind === 'rule' ? map.gateSources.find(({ id }) => id === selected.id) : undefined;

  function updateWatch(next: string[]) {
    setWatch(next);
    try { window.localStorage.setItem(WATCH_KEY, JSON.stringify(next)); } catch { /* Storage is optional. */ }
  }

  async function check(host: string) {
    if (inFlight.current.has(host)) return;
    const request = new AbortController();
    inFlight.current.set(host, request);
    setChecks((last) => ({ ...last, [host]: 'checking' }));
    try {
      const { status } = await localApi<{ status: CheckStatus }>(`probe?host=${encodeURIComponent(host)}`, request.signal);
      if (!request.signal.aborted) setChecks((last) => ({ ...last, [host]: status }));
    } catch {
      if (!request.signal.aborted) setChecks((last) => ({ ...last, [host]: 'proxy-unavailable' }));
    } finally {
      inFlight.current.delete(host);
    }
  }

  if (!onlyLocal()) return <section className="mc-card mc-stack">
    <h1 className="mc-display mc-h2">Live Clash</h1>
    <p>Run <code>npm run local</code> on this computer to open the local dashboard.</p>
  </section>;

  const currentMode = state?.current.mode;
  const watchedSite = !!site && watch.includes(site.host);
  const total = state ? formatRate(map.view.totalKBps) : '—';
  return <>
    <ConfigMap live view={map.view} chains={map.chains} siteChecks={checks} flight={null} selected={selected} hover={hover}
      onSelect={setSelected} onHover={setHover} onSite={(id) => setSelected({ kind: 'site', id })}
      onGate={(id) => setSelected({ kind: 'rule', id })} onExpand={setExpanded}>
      <div className="mc-card__head">
        <div>
          <h1 className="mc-display mc-h2">Live Clash</h1>
          <span className="mc-small mc-muted">
            {error ? (state ? 'Last snapshot' : 'Disconnected') : state ? 'Connected' : 'Connecting…'}
            {currentMode && ` · ${currentMode}`}{state && ` · ${total} · ${state.current.connections.length} connections`}
          </span>
        </div>
        <span className="mc-pill">Read-only</span>
      </div>
      {error && <p className="mc-config-error" role="status">{error}</p>}
      <form className="mc-card__tools mc-replay-tools" onSubmit={(event) => {
        event.preventDefault();
        const host = watchedDomain(input);
        setInputError(!host);
        if (!host) return;
        if (!watch.includes(host)) updateWatch([...watch, host]);
        setInput('');
      }}>
        <label className="mc-search">
          <input type="text" className="mc-search__input" aria-label="Website to watch" placeholder="example.com"
            value={input} onChange={(event) => { setInput(event.currentTarget.value); setInputError(false); }} />
        </label>
        <button type="submit" className="mc-btn mc-btn--primary">Watch website</button>
        {selected && <button type="button" className="mc-btn mc-btn--ghost" onClick={() => { setSelected(null); setHover(null); }}>
          Show all
        </button>}
        {inputError && <span className="mc-config-error" role="alert">Enter a website domain.</span>}
      </form>
    </ConfigMap>
    <section className="mc-card mc-details mc-stack" aria-label="Live details">
      <h2 className="mc-display mc-h2">Details</h2>
      {site && <>
        <strong>{site.host}</strong>
        <span>{site.active ? `${error ? 'Last seen' : 'Active'} · ${formatRate(site.rate)}` : 'No active connection'}</span>
        {!!site.path.length && <span>{site.path.join(' → ')}</span>}
        {site.rule && <span>{[site.rule.type, site.rule.value].filter(Boolean).join(' · ')}</span>}
        {checks[site.host] && <span role="status">{statusText[checks[site.host]]}</span>}
        {!!watchedDomain(site.host) && <div className="mc-card__tools mc-replay-tools">
          <button className="mc-btn mc-btn--ghost" type="button" disabled={checks[site.host] === 'checking'}
            onClick={() => void check(site.host)}>Check HTTPS</button>
          <button className="mc-btn mc-btn--ghost" type="button" onClick={() =>
            updateWatch(watchedSite ? watch.filter((host) => host !== site.host) : [...watch, site.host])}>
            {watchedSite ? 'Stop watching' : 'Watch website'}
          </button>
        </div>}
      </>}
      {!site && selectedPolicy && <strong>{selectedPolicy.name} · {selectedPolicy.node.name}</strong>}
      {!!hops.length && <><strong>Dialer chain</strong><ol className="mc-config-detail-list">
        {[...hops].reverse().map((hop, i) => <li key={i}>{hop.leaf && hop.leaf !== hop.name ? `${hop.leaf} (${hop.name})` : hop.name} · {hop.kind}</li>)}
        {selectedPolicy && <li>{selectedPolicy.node.name} · Exit</li>}
      </ol></>}
      {gate && <ol className="mc-config-detail-list">
        {gate.rules.map((rule) => <li key={rule.num}>#{rule.num} {rule.type} {rule.value} → {rule.target}</li>)}
      </ol>}
      {!selected && <span className="mc-small mc-muted">Select a website, cat or rule.</span>}
    </section>
  </>;
}
