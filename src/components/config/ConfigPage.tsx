import { useMemo, useRef, useState } from 'react';
import sampleRecording from '../../../fixtures/sample-recording.json?raw';
import sample from '../../../fixtures/sample-config.yaml?raw';
import { MAP } from '../../lib/geometry';
import { parseRecording } from '../../lib/config/recording';
import { dialerChain, prepareReplay, replayRate } from '../../lib/config/replay';
import { domainName } from '../../lib/config/evaluate';
import { parseConfig, type ConfigModel } from '../../lib/config/parse';
import { configView } from '../../lib/config/view';
import { RULE_CHIP } from '../../theme';
import type { Highlight, PolicyId } from '../../types';
import { cx } from '../cx';
import { SearchIcon } from '../icons';
import { ConfigDetails } from './ConfigDetails';
import { ConfigMap } from './ConfigMap';
import { ReplayTimeline, replayTime } from './ReplayTimeline';

const PAGE_SIZE = 24;
const MAX_TESTED = 12;

export function ConfigPage() {
  const [file, setFile] = useState<{ name: string; config: ConfigModel } | null>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const load = useRef(0);

  async function open(name: string, read: () => string | Promise<string>) {
    const request = ++load.current;
    setError('');
    try {
      const config = parseConfig(await read());
      if (request === load.current) setFile({ name, config });
    } catch {
      if (request === load.current) setError('Could not read this Clash YAML file.');
    }
  }

  return (
    <>
      <header className="mc-topbar"><h1 className="mc-display mc-title">Config</h1></header>
      {file ? <ConfigWorkspace name={file.name} config={file.config} onClose={() => setFile(null)} /> : (
        <section className={cx('mc-card', 'mc-config-drop', dragging && 'is-over')}
          aria-label="Open a Clash config"
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const local = event.dataTransfer.files[0];
            if (local) void open(local.name, () => local.text());
          }}>
          <h2 className="mc-display mc-h2">Drop a Clash YAML file</h2>
          <span className="mc-muted">Stays in your browser</span>
          <div className="mc-card__tools">
            <button type="button" className="mc-btn mc-btn--primary" onClick={() => picker.current?.click()}>Choose file</button>
            <button type="button" className="mc-btn mc-btn--ghost" onClick={() => void open('sample-config.yaml', () => sample)}>Try sample</button>
          </div>
          <input ref={picker} type="file" accept=".yaml,.yml" aria-label="Clash config file" hidden
            onChange={(event) => {
              const local = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (local) void open(local.name, () => local.text());
            }} />
          {error && <p className="mc-config-error" role="alert">{error}</p>}
        </section>
      )}
    </>
  );
}

function ConfigWorkspace({ name, config, onClose }: { name: string; config: ConfigModel; onClose: () => void }) {
  const [hosts, setHosts] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<PolicyId | null>(null);
  const [reveal, setReveal] = useState('');
  const [selected, setSelected] = useState<Highlight | null>(null);
  const [hover, setHover] = useState<Highlight | null>(null);
  const [flight, setFlight] = useState<{ host: string; id: number } | null>(null);
  const [hostText, setHostText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const rulePanel = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState<{
    name: string;
    replay: ReturnType<typeof prepareReplay>;
    skipped: number;
    request: number;
  } | null>(null);
  const replay = loaded?.replay;
  const [bucket, setBucket] = useState(0);
  const [recordingError, setRecordingError] = useState('');
  const recordingPicker = useRef<HTMLInputElement>(null);
  const recordingRequest = useRef(0);
  const staticData = useMemo(() => configView(config, { hosts, expanded, reveal }), [config, hosts, expanded, reveal]);
  const staticChains = useMemo(() => new Map(staticData.view.policies.map((policy) =>
    [policy.id, dialerChain(policy.node.name, staticData.index)])), [staticData]);
  const frames = useMemo(() => replay && (expanded ? replay.frameSet(expanded) : replay.collapsed), [replay, expanded]);
  const data = frames ? frames(bucket) : staticData;
  const currentBucket = replay?.buckets.get(bucket);
  const group = selected?.kind === 'site' ? replay?.groupById.get(selected.id) : undefined;
  const expandedHosts = replay && expanded ? data.view.policyById[expanded]?.routes.slice(MAP.maxVisibleSites)
    .flatMap((route) => replay.groupById.get(route.site.id)?.hosts ?? []) : undefined;

  async function openRecording(name: string, read: () => string | Promise<string>) {
    const request = ++recordingRequest.current;
    setRecordingError('');
    try {
      const recording = parseRecording(await read());
      if (request !== recordingRequest.current) return;
      setLoaded({ name, replay: prepareReplay(config, recording), skipped: recording.skipped, request });
      setBucket(0);
      setSelected(null);
      setHover(null);
      setFlight(null);
      setExpanded(null);
      setReveal('');
      setQuery('');
      setPage(0);
    } catch {
      if (request === recordingRequest.current) setRecordingError('Could not read this traffic recording.');
    }
  }

  function select(spot: Highlight) {
    setHover(null);
    setSelected(spot);
  }

  function fly(host: string) {
    select({ kind: 'site', id: host });
    setFlight((last) => ({ host, id: (last?.id ?? 0) + 1 }));
  }

  function selectGate(id: string) {
    select({ kind: 'rule', id });
    if (id !== 'overflow') return;
    const start = data.gateSources.find((gate) => gate.id === id)?.rules[0]?.num;
    if (start === undefined) return;
    setQuery('');
    setPage(Math.floor(config.rules.findIndex((rule) => rule.num === start) / PAGE_SIZE));
    rulePanel.current?.scrollIntoView({ block: 'start' });
    requestAnimationFrame(() => rulePanel.current?.querySelector<HTMLElement>(`[data-rule="${start}"]`)?.focus());
  }

  const search = query.trim().toLowerCase();
  const rules = config.rules.filter((rule) => !search ||
    [`#${rule.num}`, rule.type, rule.value, rule.target, ...rule.options].some((field) => field.toLowerCase().includes(search)));
  const pages = Math.max(1, Math.ceil(rules.length / PAGE_SIZE));
  const selectedSite = selected?.kind === 'site' ? data.outcomes.get(selected.id) : undefined;

  return (
    <>
      <ConfigMap view={data.view} selected={selected} hover={hover} flight={flight}
        onSelect={select} onHover={setHover} onGate={selectGate} onSite={replay ? (id) => select({ kind: 'site', id }) : fly}
        chains={replay?.chains ?? staticChains}
        onExpand={(policy) => { setReveal(''); setExpanded(policy); }}>
        <div className="mc-card__head">
          <div className="mc-grow">
            <h2 className="mc-display mc-h2 mc-config-filename">{name}</h2>
            <span className="mc-small mc-muted">{config.nodes.length} cats · {config.groups.length} baskets · {config.rules.length} rules</span>
          </div>
          <div className="mc-card__tools">
            <span className="mc-pill">{config.mode === 'direct' ? 'All direct' : config.mode === 'global' ? 'Global · pick unknown' : 'Rule mode'}</span>
            <span className="mc-pill">Read-only</span>
            {replay && <span className="mc-pill">Paths estimated from config</span>}
            {!!loaded?.skipped && <span className="mc-pill mc-pill--muted">
              {loaded.skipped} {loaded.skipped === 1 ? 'sample' : 'samples'} skipped
            </span>}
            <button type="button" className="mc-btn mc-btn--ghost" onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="mc-card__tools mc-replay-tools">
          {loaded ? (
            <>
              <span className="mc-small mc-muted mc-config-filename">
                {loaded.name} · {replayTime(loaded.replay.count * loaded.replay.bucketSeconds)}
              </span>
              <button type="button" className="mc-btn mc-btn--ghost" onClick={() => recordingPicker.current?.click()}>Change</button>
            </>
          ) : (
            <>
              <button type="button" className="mc-btn mc-btn--ghost" onClick={() => recordingPicker.current?.click()}>Add recording</button>
              <button type="button" className="mc-btn mc-btn--ghost"
                onClick={() => void openRecording('sample-recording.json', () => sampleRecording)}>Try sample recording</button>
            </>
          )}
          <input type="file" ref={recordingPicker} accept=".json,application/json" aria-label="Traffic recording file" hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void openRecording(file.name, () => file.text());
            }} />
          {recordingError && <p className="mc-config-error" role="alert">{recordingError}</p>}
          {replay && selected && <button type="button" className="mc-btn mc-btn--ghost"
            onClick={() => { setSelected(null); setHover(null); }}>Show all</button>}
        </div>
        {loaded && <ReplayTimeline key={loaded.request} bucket={bucket} count={loaded.replay.count}
          seconds={loaded.replay.bucketSeconds} onBucket={setBucket} />}
        {expandedHosts && expandedHosts.length > 0 && <ul className="mc-replay-hosts" aria-label="Expanded websites">
          {expandedHosts.map(({ host, outcome }) => <li key={host}>
            <span>{host} {outcome.rule && `· #${outcome.rule.num}`}</span>
            <span>{replayRate(currentBucket?.hosts.get(host))}</span>
          </li>)}
        </ul>}
        {!replay && <form className="mc-tester mc-config-tester" onSubmit={(event) => {
          event.preventDefault();
          const host = domainName(hostText);
          setInvalid(!host);
          if (!host) return;
          setHosts((before) => [...before.filter((item) => item !== host), host].slice(-MAX_TESTED));
          setExpanded(null);
          setReveal(host);
          fly(host);
        }}>
          <label className="mc-search">
            <SearchIcon />
            <input className="mc-search__input" aria-label="Domain to test" placeholder="example.org" value={hostText}
              onChange={(event) => { setHostText(event.currentTarget.value); setInvalid(false); }} />
          </label>
          <button className="mc-btn mc-btn--primary" type="submit">Test domain</button>
          {selected && (
            <button className="mc-btn mc-btn--ghost" type="button" onClick={() => {
              setSelected(null); setHover(null); setFlight(null);
            }}>Show all</button>
          )}
          {invalid && <span className="mc-config-error" role="alert">Enter a domain name.</span>}
          <span className="mc-small mc-muted" aria-live="polite">
            {selectedSite && selected ? `${selected.id} → ${selectedSite.target ?? 'No known target'}${selectedSite.earlier.length ? ' ?' : ''}` : ''}
          </span>
        </form>}
      </ConfigMap>

      <div className="mc-row">
        <section ref={rulePanel} className="mc-card mc-rules" aria-label="Config rules">
          <div className="mc-rules__head"><h2 className="mc-display mc-h2">Rules</h2><span className="mc-pill">{rules.length}</span></div>
          <label className="mc-search mc-config-search">
            <SearchIcon />
            <input type="search" className="mc-search__input" aria-label="Search config rules" placeholder="Search rules" value={query}
              onChange={(event) => { setQuery(event.currentTarget.value); setPage(0); }} />
          </label>
          {rules.length > 0 ? (
            <ol className="mc-rule-list">
              {rules.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((rule) => {
                const id = data.blockByRule.get(rule.num);
                const tone = RULE_CHIP[rule.type] ?? RULE_CHIP.MATCH;
                const spot: Highlight | null = id ? { kind: 'rule', id } : null;
                return (
                  <li key={rule.num} value={rule.num}>
                    <button type="button" data-rule={rule.num}
                      className={cx('mc-rule', 'mc-config-rule', !!id && (hover ?? selected)?.id === id && 'is-highlighted')}
                      title={[rule.type, rule.value, rule.target, ...rule.options].filter(Boolean).join(', ')}
                      onMouseEnter={() => setHover(spot)} onMouseLeave={() => setHover(null)}
                      onClick={() => { if (spot) select(spot); }}>
                      <span className="mc-rule__index">{rule.num}</span>
                      <span className="mc-rule__type" style={{ background: tone?.bg, color: tone?.ink }}>{rule.type}</span>
                      <span className="mc-rule__value">{[rule.value, ...rule.options].filter(Boolean).join(' · ') || 'the rest'}</span>
                      <span className="mc-rule__target">{rule.target || 'Unknown'}</span>
                      {replay && <span className="mc-small">{replayRate(currentBucket?.rules.get(rule.num))}</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : <p className="mc-empty">{query ? 'No matching rules.' : 'No rules in file.'}</p>}
          {pages > 1 && (
            <div className="mc-card__tools">
              <button type="button" className="mc-btn mc-btn--ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="mc-small" aria-live="polite">Page {page + 1} of {pages}</span>
              <button type="button" className="mc-btn mc-btn--ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </section>
        <ConfigDetails config={config} data={data} selected={selected} onSelect={select}
          replay={replay ? { group, hostRates: currentBucket?.hosts, chains: replay.chains } : undefined} />
      </div>
    </>
  );
}
