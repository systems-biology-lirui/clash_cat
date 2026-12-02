import { useEffect, useMemo, useRef, useState } from 'react';
import type { Highlight, PolicyId } from '../../types';
import { connectionHost, liveMap, localApi, pinHost, watchedDomain, type CheckStatus, type CoreConnection, type CoreSnapshot } from '../../lib/live/model';
import { formatRate } from '../../lib/encodings';
import { siteIdentity } from '../../lib/live/presentation';
import { ChainBuilder } from './ChainBuilder';
import { ConfigMap } from '../config/ConfigMap';
import { Cat } from '../Cat';
import { CloseIcon, SiteIcon } from '../icons';

const WATCH_KEY = 'meow-watched-sites';
const EMPTY: CoreSnapshot = { time: 0, connections: [], proxies: {}, rules: [], mode: '' };
const onlyLocal = () => typeof window !== 'undefined' && window.location.hostname === '127.0.0.1';

function readWatchlist(): string[] {
  if (!onlyLocal()) return [];
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(WATCH_KEY) ?? '[]');
    return Array.isArray(list) ? [...new Set(list.filter((host): host is string =>
      typeof host === 'string' && host === pinHost(host)))] : [];
  } catch {
    return [];
  }
}

function useController() {
  const [state, setState] = useState<{ current: CoreSnapshot; previous: CoreSnapshot | null; retained: ReadonlyMap<string, CoreConnection> } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!onlyLocal()) return;
    const lifetime = new AbortController();
    let timer: number;
    let metadata = EMPTY;
    let refreshed = -Infinity;
    const retained = new Map<string, CoreConnection>();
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
        for (const entry of current.connections) {
          const host = connectionHost(entry);
          if (!host) continue;
          retained.delete(host);
          retained.set(host, entry);
        }
        while (retained.size > 500) retained.delete(retained.keys().next().value as string);
        setState((last) => ({ current, previous: last?.current ?? null, retained: new Map(retained) }));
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
  const [pinOpen, setPinOpen] = useState(false);
  const [inputError, setInputError] = useState(false);
  const [expanded, setExpanded] = useState<PolicyId | null>(null);
  const [selected, setSelected] = useState<Highlight | null>(null);
  const [selectedHost, setSelectedHost] = useState('');
  const [chainDraft, setChainDraft] = useState<string[] | null>(null);
  const chainBuilder = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Highlight | null>(null);
  const [checks, setChecks] = useState<Record<string, CheckStatus | 'checking'>>({});
  const inFlight = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const pending = inFlight.current;
    return () => { for (const request of pending.values()) request.abort(); pending.clear(); };
  }, []);

  const failedHosts = useMemo(() => new Set(Object.keys(checks).filter((host) => checks[host] === 'unreachable')), [checks]);
  const map = useMemo(() => liveMap(state?.current ?? EMPTY, state?.previous ?? null, watch, expanded, state?.retained, failedHosts, Object.keys(checks)),
    [state, watch, expanded, failedHosts, checks]);
  const routeId = selected?.kind === 'site'
    ? (map.entries.has(selected.id) ? selected.id : [...map.entries].find(([, entry]) => entry.hosts.includes(selectedHost))?.[0])
    : undefined;
  const site = routeId ? map.entries.get(routeId) : undefined;
  const activeHost = site?.hosts.includes(selectedHost) ? selectedHost : site?.host ?? '';
  const focus = routeId ? { kind: 'site' as const, id: routeId } : selected;
  const selectedPolicy = selected?.kind === 'group' ? map.view.policyById[selected.id] :
    selected?.kind === 'node' ? map.view.policies.find((policy) => policy.node.id === selected.id) :
      routeId ? map.view.policyById[map.view.routeBySite[routeId]?.policy] : undefined;
  const detailNode = selected?.kind === 'node' ? map.index.nodes.get(selected.id.replace(/^node:/, '')) : undefined;
  const hops = selectedPolicy ? map.chains.get(selectedPolicy.id) ?? [] : [];
  const groupName = selectedPolicy && map.groupNames.get(selectedPolicy.id);
  const group = groupName ? state?.current.proxies[groupName] : undefined;
  const gate = selected?.kind === 'rule' ? map.gateSources.find(({ id }) => id === selected.id) : undefined;
  const editNodes = Object.entries(state?.current.proxies ?? {})
    .filter(([name, proxy]) => !proxy.all && !/^(direct|reject|pass|compatible|dns)([-_].*)?$/i.test(name))
    .map(([name]) => name);
  const seed = [...new Set([...hops].reverse().flatMap(({ leaf }) => leaf && editNodes.includes(leaf) ? [leaf] : [])
    .concat(selectedPolicy?.node.name ?? detailNode?.name ?? '').filter((name) => editNodes.includes(name)))];

  function selectSite(id: string, host = map.entries.get(id)?.host ?? '') {
    setSelectedHost(host);
    setSelected({ kind: 'site', id });
  }

  function openChain(initial: string[]) {
    setChainDraft(initial);
    requestAnimationFrame(() => chainBuilder.current?.scrollIntoView({ block: 'nearest' }));
  }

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

  if (!onlyLocal()) return <>
    <header className="mc-topbar"><h1 className="mc-display mc-title">Live Clash</h1></header>
    <section className="mc-card mc-live-empty"><Cat fur="lilac" size={52} sleeping />
      <h2 className="mc-display mc-h2">Open the local dashboard</h2>
      <p>Run <code>npm run local</code> on this computer.</p>
    </section>
  </>;

  const currentMode = state?.current.mode;
  const watchedSite = !!site && watch.includes(activeHost);
  const total = state ? formatRate(map.view.totalKBps) : '—';
  const status = error ? (state ? 'Last snapshot' : 'Disconnected') : state ? 'Connected' : 'Connecting…';
  return <>
    <header className="mc-live-header">
      <div>
        <h1 className="mc-display mc-title">Live Clash</h1>
        <div className="mc-live-status"><span className={state && !error ? 'is-connected' : ''}>{status}</span>
          {currentMode && <span>{currentMode} mode</span>}<span>Read-only</span>
        </div>
      </div>
      {state && <dl className="mc-live-metrics">
        <div><dt>Traffic</dt><dd>{total}</dd></div>
        <div><dt>Connections</dt><dd>{state.current.connections.filter(entry => connectionHost(entry)).length}</dd></div>
      </dl>}
    </header>
    <ConfigMap live view={map.view} chains={map.chains} siteChecks={checks} nodeLabels={map.nodeLabels} flight={null} selected={focus} hover={hover}
      empty={map.entries.size === 0 ? <div className="mc-live-empty" role="status">
        <Cat fur="grey" size={52} sleeping />
        <h3 className="mc-display mc-h2">{error ? 'Controller unavailable' : state ? 'No active connections' : 'Waiting for Clash'}</h3>
        {error && <p>{error}</p>}
      </div> : undefined}
      onSelect={setSelected} onHover={setHover} onSite={selectSite}
      onPin={host => { if (pinHost(host) && !watch.includes(host)) updateWatch([...watch, host]); }}
      onGate={(id) => setSelected({ kind: 'rule', id })} onExpand={setExpanded}>
      <div className="mc-card__head">
        <h2 className="mc-display mc-h2">Routing map</h2>
        <div className="mc-card__tools">
          <button type="button" className="mc-btn mc-btn--ghost" aria-expanded={pinOpen}
            onClick={() => setPinOpen(!pinOpen)}>Pin website</button>
          <button type="button" className="mc-btn mc-btn--ghost" disabled={!editNodes.length} onClick={() => openChain([])}>Build chain</button>
        </div>
      </div>
      {error && map.entries.size > 0 && <p className="mc-config-error" role="status">{error}</p>}
      {pinOpen && <form className="mc-live-pin-form" onSubmit={(event) => {
        event.preventDefault();
        const host = pinHost(input);
        setInputError(!host);
        if (!host) return;
        if (!watch.includes(host)) updateWatch([...watch, host]);
        setInput('');
        setPinOpen(false);
      }}>
        <label className="mc-search">
          <input autoFocus type="text" className="mc-search__input" aria-label="Website to watch" placeholder="example.com"
            value={input} onChange={(event) => { setInput(event.currentTarget.value); setInputError(false); }} />
        </label>
        <button type="submit" className="mc-btn mc-btn--primary">Pin</button>
        {inputError && <span className="mc-config-error" role="alert">Enter a website domain.</span>}
      </form>}
      {watch.length > 0 && <aside className="mc-live-pinned" aria-label="Pinned websites">
        <strong className="mc-small">Pinned</strong>
        <div className="mc-live-pinned__sites">
          {watch.map((host) => {
            const pinned = [...map.entries].find(([, entry]) => entry.hosts.includes(host));
            const identity = siteIdentity(host);
            return <button type="button" key={host} className={`mc-live-pin${failedHosts.has(host) ? ' is-unreachable' : ''}`}
              title={host} aria-label={`Inspect pinned ${host}`} aria-pressed={selectedHost === host && !!site}
              onClick={() => pinned && selectSite(pinned[0], host)}>
              <SiteIcon kind={identity.kind} color="currentColor" />{identity.label}{failedHosts.has(host) && ' ×'}
            </button>;
          })}
        </div>
      </aside>}
    </ConfigMap>
    {selected && <section className="mc-card mc-live-details mc-stack" aria-label="Live details">
      <div className="mc-card__head"><h2 className="mc-display mc-h2">Route details</h2>
        <button type="button" className="mc-icon-btn" aria-label="Show all routes" onClick={() => { setSelected(null); setHover(null); }}>
          <CloseIcon />
        </button>
      </div>
      {site && <>
        <div className="mc-live-site-title">
          <span className="mc-live-site-icon"><SiteIcon kind={siteIdentity(activeHost).kind} color="currentColor" size={21} /></span>
          <div><strong className="mc-display mc-h2">{site.label}</strong>
            <div className="mc-muted mc-small">{activeHost}</div>
          </div>
        </div>
        {site.hosts.length > 1 ? <label className="mc-stack">
          <span className="mc-small">Host</span>
          <select className="mc-select" aria-label="Exact host" value={activeHost} onChange={(event) => setSelectedHost(event.currentTarget.value)}>
            {site.hosts.map((host) => <option key={host}>{host}</option>)}
          </select>
        </label> : null}
        <span>{site.active ? `${error ? 'Last seen' : 'Active'} · ${formatRate(site.rate)}` : 'No active connection'}</span>
        {!!site.path.length && <div className="mc-stack mc-stack--sm">
          <strong className="mc-small mc-muted">{site.active && !error ? 'Observed route' : 'Last observed route'}</strong>
          <ol className="mc-live-chain">{site.path.map((name, i) => <li key={i}>{name}</li>)}</ol>
        </div>}
        {site.rule ? <span>Rule #{site.rule.num} · {[site.rule.type, site.rule.value].filter(Boolean).join(' · ')}</span>
          : site.path.length > 0 && <span>{site.reported ? `Reported rule · ${site.reported} · Number unknown` : 'Rule unknown'}</span>}
        {checks[activeHost] && <span role="status">{statusText[checks[activeHost]]}</span>}
        {site.failed && site.path.length > 0 && <span className="mc-small mc-muted">Route from Clash connection history.</span>}
        {!!pinHost(activeHost) && <div className="mc-card__tools mc-replay-tools">
          {!!watchedDomain(activeHost) && <button className="mc-btn mc-btn--ghost" type="button" disabled={checks[activeHost] === 'checking'}
            onClick={() => void check(activeHost)}>Check HTTPS</button>}
          <button className="mc-btn mc-btn--ghost" type="button" onClick={() =>
            updateWatch(watchedSite ? watch.filter((host) => host !== activeHost) : [...watch, activeHost])}>
            {watchedSite ? 'Unpin website' : 'Pin website'}
          </button>
        </div>}
      </>}
      {!site && (selectedPolicy || detailNode) && <strong>{selectedPolicy
        ? `${selectedPolicy.name} · ${selectedPolicy.node.name}` : detailNode?.name}</strong>}
      {!site && group?.all && <div className="mc-stack">
        <strong className="mc-small mc-muted">{group.type.toLowerCase() === 'selector' ? 'Manual selection' : group.type} · {groupName}</strong>
        <ul className="mc-group-options">{group.all.map(name => {
          const member = state?.current.proxies[name];
          const via = member?.['dialer-proxy'];
          const route = via ? `Via ${via}` : member?.all ? 'Group' : !member ? 'Unknown' :
            name === 'DIRECT' ? 'Direct' : 'Single hop';
          return <li key={name}><span>{name}</span><small>{route}</small>{name === group.now && <b className="mc-pill">Selected</b>}</li>;
        })}</ul>
      </div>}
      {!!hops.length && <><strong className="mc-small mc-muted">Dialer chain</strong><ol className="mc-live-chain" aria-label="Dialer chain">
        {[...hops].reverse().map((hop, i) => <li key={i}>
          {hop.fur && <Cat mini fur={hop.fur} size={24} />}
          <span>{hop.leaf && hop.leaf !== hop.name ? `${hop.leaf} (${hop.name})` : hop.name}
            <small>{i ? 'Relay' : 'Entry'} · {hop.kind}</small></span>
        </li>)}
        {selectedPolicy && <li><Cat mini fur={selectedPolicy.node.fur} size={24} /><span>{selectedPolicy.node.name}<small>Exit</small></span></li>}
      </ol></>}
      {!!seed.length && <button type="button" className="mc-btn mc-btn--ghost" onClick={() => openChain(seed)}>
        {hops.length ? 'Edit chain draft' : 'Start chain here'}
      </button>}
      {gate && <ol className="mc-config-detail-list">
        {gate.rules.map((rule) => <li key={rule.num}>{rule.type === 'UNREPORTED' ? 'Clash did not report a matching rule number.'
          : `#${rule.num} ${rule.type} ${rule.value} → ${rule.target}`}</li>)}
      </ol>}
      {!site && !gate && !selectedPolicy && !detailNode && <p className="mc-muted">This route is no longer active.</p>}
    </section>}
    {chainDraft && <div ref={chainBuilder}>
      <ChainBuilder key={JSON.stringify(chainDraft)} nodes={editNodes} initial={chainDraft} onClose={() => setChainDraft(null)} />
    </div>}
  </>;
}
