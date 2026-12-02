import { useState } from 'react';
import { dialerEdits, shortNodeName } from '../../lib/live/presentation';

interface Props {
  nodes: string[];
  initial: string[];
  onClose: () => void;
}

export function ChainBuilder({ nodes, initial, onClose }: Props) {
  const [chain, setChain] = useState(initial);
  const [candidate, setCandidate] = useState('');
  const [copied, setCopied] = useState(false);
  const yaml = dialerEdits(chain);

  function move(index: number, offset: number) {
    const next = [...chain];
    const peer = index + offset;
    [next[index], next[peer]] = [next[peer], next[index]];
    setChain(next);
    setCopied(false);
  }

  return <section className="mc-card mc-details mc-stack" aria-label="Chain builder">
    <div className="mc-card__head">
      <h2 className="mc-display mc-h2">Chain builder</h2>
      <button type="button" className="mc-btn mc-btn--ghost" onClick={onClose}>Close</button>
    </div>
    <p className="mc-small mc-muted">Add nodes in the order traffic should pass through them.</p>
    <div className="mc-card__tools mc-replay-tools">
      <select className="mc-select" aria-label="Node to add" value={candidate} onChange={(event) => setCandidate(event.currentTarget.value)}>
        <option value="">Choose node</option>
        {nodes.filter((node) => !chain.includes(node)).map((node) => <option key={node} value={node}>{node}</option>)}
      </select>
      <button type="button" className="mc-btn mc-btn--primary" disabled={!candidate} onClick={() => {
        setChain([...chain, candidate]); setCandidate(''); setCopied(false);
      }}>Add node</button>
    </div>
    {chain.length > 0 && <ol className="mc-chain-steps">
      {chain.map((node, i) => <li key={node}>
        <strong title={node}>{shortNodeName(node)}</strong>
        <span className="mc-small mc-muted">{i === 0 ? 'Entry' : i === chain.length - 1 ? 'Exit' : 'Relay'}</span>
        <div className="mc-card__tools">
          <button type="button" className="mc-btn mc-btn--ghost" aria-label={`Move ${node} earlier`} disabled={i === 0}
            onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="mc-btn mc-btn--ghost" aria-label={`Move ${node} later`} disabled={i === chain.length - 1}
            onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="mc-btn mc-btn--ghost" aria-label={`Remove ${node}`}
            onClick={() => { setChain(chain.filter((name) => name !== node)); setCopied(false); }}>×</button>
        </div>
      </li>)}
    </ol>}
    {yaml && <>
      <label className="mc-stack">
        <span className="mc-small">Merge these fields into the matching proxy entries, then reload Clash.</span>
        <textarea aria-label="Dialer proxy settings" readOnly rows={Math.min(18, 2 * chain.length + 1)} value={yaml}
          className="mc-chain-yaml" onFocus={(event) => event.currentTarget.select()} />
      </label>
      <button type="button" className="mc-btn mc-btn--ghost" onClick={() =>
        void navigator.clipboard?.writeText(yaml).then(() => setCopied(true), () => setCopied(false))}>
        {copied ? 'Copied' : 'Copy YAML'}
      </button>
    </>}
  </section>;
}
