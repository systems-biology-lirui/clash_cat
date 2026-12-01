import type { ReactNode } from 'react';
import { configChainLabel, configuredPick, nodeId, policyId, type configView } from '../../lib/config/view';
import type { ConfigModel } from '../../lib/config/parse';
import type { Highlight } from '../../types';
import { Cat } from '../Cat';
import { BasketIcon } from '../icons';

interface Props {
  config: ConfigModel;
  data: ReturnType<typeof configView>;
  selected: Highlight | null;
  onSelect: (spot: Highlight) => void;
}

function countsByType(items: Array<{ type: string }>) {
  const counts = new Map<string, number>();
  for (const { type } of items) counts.set(type || 'Unknown', (counts.get(type || 'Unknown') ?? 0) + 1);
  return [...counts].map(([type, count]) => `${type} ${count}`).join(' · ');
}

export function ConfigDetails({ config, data, selected, onSelect }: Props) {
  const { groups, nodes } = data.index;
  const policy = selected?.kind === 'group' ? data.view.policyById[selected.id] : undefined;
  const name = policy?.name ?? (selected?.id === 'direct' ? 'DIRECT' : selected?.id.replace(/^(group|node):/, ''));
  const group = selected?.kind === 'group' && name && !(name === 'GLOBAL' && config.mode === 'global')
    ? groups.get(name) : undefined;
  const node = selected?.kind === 'node' && name ? nodes.get(name) : undefined;
  const site = selected?.kind === 'site' ? data.outcomes.get(selected.id) : undefined;
  const gate = selected?.kind === 'rule' ? data.gateSources.find((entry) => entry.id === selected.id) : undefined;
  const inspect = (name: string) => groups.has(name)
    ? onSelect({ kind: 'group', id: policyId(name) })
    : onSelect({ kind: 'node', id: nodeId(name) });
  let details: ReactNode;

  if (site && selected) {
    const pick = site.target && config.mode !== 'global' ? configuredPick(site.target, data.index) : null;
    details = (
      <div className="mc-stack">
        <strong className="mc-display mc-details__name">{selected.id}</strong>
        <span>{site.target ?? 'No known target'}{site.result === 'likely' ? ' · Likely' : ''}</span>
        {site.rule && <code>#{site.rule.num} {site.rule.type}{site.rule.value && `,${site.rule.value}`}</code>}
        {pick && pick.chain.length > 1 && <span className="mc-small mc-muted">Configured chain · {configChainLabel(pick.chain, data.index)}</span>}
        {site.target === 'GLOBAL' && config.mode === 'global' && <span className="mc-small mc-muted">Runtime pick unknown</span>}
        {site.earlier.length > 0 && (
          <div>
            <strong className="mc-small">Could be caught earlier by</strong>
            <ul className="mc-config-detail-list">
              {site.earlier.map((rule) => <li key={rule.num}>#{rule.num} {rule.type} {rule.value}</li>)}
            </ul>
          </div>
        )}
      </div>
    );
  } else if (gate) {
    details = (
      <div className="mc-stack">
        <strong className="mc-display mc-details__name">{gate.target || 'More rule blocks'}</strong>
        <ul className="mc-config-detail-list">
          {gate.rules.map((rule) => <li key={rule.num}>#{rule.num} {rule.type} {rule.value} → {rule.target || 'Unknown'}</li>)}
        </ul>
      </div>
    );
  } else if (group) {
    const pick = configuredPick(group.name, data.index);
    details = (
      <div className="mc-stack">
        <strong className="mc-display mc-details__name">{group.name}</strong>
        <span className="mc-small mc-muted">{group.type} · {data.index.targetCounts.get(group.name) ?? 0} rules</span>
        <span className="mc-small mc-muted">{pick.leaf ? `Configured chain · ${configChainLabel(pick.chain, data.index)}` : 'Configured pick unknown'}</span>
        {group.members.map((member) => (
          <button key={member} type="button" className="mc-member" onClick={() => inspect(member)}>
            {groups.has(member) ? <BasketIcon /> : <Cat fur={member === 'DIRECT' ? 'white' : nodes.get(member)?.fur ?? 'grey'} size={24} mini />}
            <span className="mc-member__name" title={member}>{member}</span>
            <span className="mc-small mc-muted">{groups.has(member) ? 'Group' : nodes.get(member)?.type}</span>
          </button>
        ))}
        {group.providers.length > 0 && <span>Providers · {group.providers.join(', ')}</span>}
        {group.includeProxies && <span>Auto-includes proxies</span>}
        {group.includeProviders && <span>Auto-includes providers</span>}
        {group.filter && <span>Filter · <code>{group.filter}</code></span>}
        {group.excludeFilter && <span>Exclude · <code>{group.excludeFilter}</code></span>}
      </div>
    );
  } else if (selected && name) {
    details = (
      <div className="mc-stack">
        <strong className="mc-display mc-details__name">{name}</strong>
        {node && <span className="mc-small mc-muted">{node.type}</span>}
        {node?.via && <button type="button" className="mc-btn mc-btn--ghost" onClick={() => inspect(node.via)}>Via {node.via}</button>}
        {policy?.config?.kind === 'unknown' && <span className="mc-small mc-muted">Pick unknown</span>}
      </div>
    );
  } else {
    details = (
      <div className="mc-stack">
        <div className="mc-tiles">
          <div className="mc-tile mc-tile--wide"><strong>Cats</strong><span>{countsByType(config.nodes) || '0'}</span></div>
          <div className="mc-tile mc-tile--wide"><strong>Baskets</strong><span>{countsByType(config.groups) || '0'}</span></div>
          <div className="mc-tile mc-tile--wide"><strong>Rules</strong><span>{countsByType(config.rules) || '0'}</span></div>
        </div>
        {data.overview.map(([target, count]) => (
          <button key={target} type="button" className="mc-member" onClick={() => inspect(target)}>
            <span className="mc-member__name" title={target}>{target}</span>
            <span className="mc-small mc-muted">{count} {count === 1 ? 'rule' : 'rules'}</span>
          </button>
        ))}
      </div>
    );
  }
  return <section className="mc-card mc-details mc-config-details" aria-label="Config details">
    <h2 className="mc-display mc-h2">Details</h2>
    {details}
  </section>;
}
