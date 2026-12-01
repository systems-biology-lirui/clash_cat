import { useMemo, useRef, useState } from 'react';
import { BUILTIN_POLICIES, configMap, policyKey, rulePolicyKey, type ClashConfig } from '../lib/clashConfig';
import { RULE_CHIP } from '../theme';
import { Cat } from './Cat';
import { ConfigMap } from './ConfigMap';
import { cx } from './cx';
import { BasketIcon } from './icons';

export function ConfigPreview({ name, config }: { name: string; config: ClashConfig }) {
  const { rules, mode } = config;
  const map = useMemo(() => configMap(config), [config]);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('');
  const [ruleNum, setRuleNum] = useState<number | null>(null);
  const inspector = useRef<HTMLDivElement>(null);

  const selectedRule = rules.find((rule) => rule.num === ruleNum);
  const active = selectedRule ? rulePolicyKey(selectedRule) : scope;
  const lane = map.lanes.find((item) => item.id === active);
  const target = lane?.name ?? active.slice('policy:'.length);
  const group = lane?.subRule ? undefined : map.groups.get(target);
  const node = lane?.subRule ? undefined : map.nodes.get(target);
  const dialer = node?.via;
  let kind = 'Reference';
  if (group) kind = group.type || 'Group';
  else if (node) kind = node.type || 'Node';
  else if (lane?.subRule) kind = 'Sub-rule';
  else if (BUILTIN_POLICIES.includes(target)) kind = 'Built-in';

  const search = query.trim().toLowerCase();
  const visibleRules = rules.filter((rule) => {
    if (scope && rulePolicyKey(rule) !== scope) return false;
    const { num, type, value, target, options } = rule;
    return !search || [`#${num}`, type, value, target, ...options].some((field) => field.toLowerCase().includes(search));
  });

  const other = new Map(BUILTIN_POLICIES.map((name) => [policyKey(name), name]));
  for (const { id, name, subRule } of map.lanes) {
    if (subRule || (!map.groups.has(name) && !map.nodes.has(name))) {
      other.set(id, subRule ? `${name} (sub-rule)` : name || 'Unknown target');
    }
  }
  for (const name of [...map.groups.keys(), ...map.nodes.keys()]) other.delete(policyKey(name));
  if (active && !lane && !group && !node && !other.has(active)) other.set(active, target);

  function inspect(id: string) {
    setScope(id);
    setRuleNum(null);
    setQuery('');
  }

  return (
    <section className="mc-card mc-config" aria-label="Clash configuration">
      <div className="mc-card__head">
        <h2 className="mc-display mc-h2 mc-config__file">{name}</h2>
        <div className="mc-card__tools">
          {mode && <span className="mc-small mc-muted">Mode · {mode}</span>}
          <span className="mc-pill">Read-only</span>
        </div>
      </div>
      <div className="mc-config__counts mc-small mc-muted">
        <span>{rules.length} {rules.length === 1 ? 'rule' : 'rules'}</span>
        <span>{config.groups.length} {config.groups.length === 1 ? 'group' : 'groups'}</span>
        <span>{config.nodes.length} {config.nodes.length === 1 ? 'node' : 'nodes'}</span>
        <span>{config.providers.length} {config.providers.length === 1 ? 'provider' : 'providers'}</span>
      </div>

      <ConfigMap map={map} active={active} onInspect={(id) => {
        inspect(id);
        inspector.current?.scrollIntoView({ block: 'nearest' });
      }} />

      <div ref={inspector} className="mc-config__inspect">
        <section className="mc-config__column" aria-label="Rules in file order">
          <div className="mc-config__inspect-head">
            <h3 className="mc-display mc-h2 mc-h2--sm">Rules</h3>
            {scope && (
              <button type="button" className="mc-btn mc-btn--ghost mc-btn--sm" onClick={() => inspect('')}>
                Show all rules
              </button>
            )}
          </div>
          <input
            type="search"
            className="mc-config__field"
            aria-label="Search rules"
            placeholder="Search rules"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {visibleRules.length ? (
            <ol className="mc-config__rules">
              {visibleRules.map((rule) => {
                const chip = RULE_CHIP[rule.type] ?? RULE_CHIP.MATCH;
                return (
                  <li key={rule.num} value={rule.num}>
                    <button
                      type="button"
                      className={cx('mc-gate mc-config__gate', ruleNum === rule.num && 'is-lit')}
                      aria-pressed={ruleNum === rule.num}
                      title={[rule.type, rule.value, rule.target, ...rule.options].filter(Boolean).join(' · ')}
                      onClick={() => setRuleNum(rule.num)}
                    >
                      <span className="mc-gate__num" style={{ background: chip?.bg, color: chip?.ink }}>{rule.num}</span>
                      <span className="mc-config__rule-text">
                        <span className="mc-gate__value">{rule.value || rule.type}</span>
                        <span className="mc-small mc-muted mc-config__truncate">{rule.type} · {rule.target || 'Unknown'}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mc-small mc-muted">
              {query ? 'No matching rules' : scope ? 'No rules target this policy' : 'No rules in file'}
            </p>
          )}
        </section>

        <section className="mc-config__column" aria-label="Policy details">
          <div className="mc-config__inspect-head">
            <h3 className="mc-display mc-h2 mc-h2--sm">Details</h3>
          </div>
          <select
            className="mc-config__field"
            aria-label="Inspect policy"
            value={active}
            onChange={(event) => inspect(event.currentTarget.value)}
          >
            <option value="">All policies</option>
            {config.groups.length > 0 && (
              <optgroup label="Groups">
                {config.groups.map(({ name }) => <option key={name} value={policyKey(name)}>{name}</option>)}
              </optgroup>
            )}
            {config.nodes.length > 0 && (
              <optgroup label="Nodes">
                {config.nodes.map(({ name }) => <option key={name} value={policyKey(name)}>{name}</option>)}
              </optgroup>
            )}
            {other.size > 0 && (
              <optgroup label="Other targets">
                {[...other].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </optgroup>
            )}
          </select>
          {active && (
            <div className="mc-config__selection">
              <strong className="mc-display">{target || 'Unknown target'}</strong>
              <span className="mc-small mc-muted">{kind}</span>
              {selectedRule && (
                <>
                  <strong className="mc-strong">#{selectedRule.num} {selectedRule.type}</strong>
                  {selectedRule.value && <code>{selectedRule.value}</code>}
                  {selectedRule.options.length > 0 && <code>{selectedRule.options.join(', ')}</code>}
                </>
              )}
              {dialer && (
                <button type="button" className="mc-config__member" onClick={() => inspect(policyKey(dialer))}>
                  Via {dialer}
                </button>
              )}
            </div>
          )}
          {group && (
            <>
              <div className="mc-config__members">
                {group.members.map((member) => {
                  const nested = map.groups.has(member);
                  const node = map.nodes.get(member);
                  const builtIn = BUILTIN_POLICIES.includes(member);
                  let type = 'Reference';
                  if (nested) type = 'Group';
                  else if (node) type = node.type || 'Node';
                  else if (builtIn) type = 'Built-in';
                  const label = (
                    <>
                      {nested ? <BasketIcon /> : <Cat fur={member === 'DIRECT' ? 'white' : 'grey'} size={22} mini />}
                      <span>{member}</span>
                      <span className="mc-small mc-muted">{type}{member === group.defaultMember ? ' · Default' : ''}</span>
                    </>
                  );
                  return nested || node || builtIn ? (
                    <button key={member} type="button" className="mc-config__member" onClick={() => inspect(policyKey(member))}>
                      {label}
                    </button>
                  ) : <div key={member} className="mc-config__member">{label}</div>;
                })}
                {group.members.length === 0 && <p className="mc-small mc-muted">No explicit members</p>}
              </div>
              {group.defaultMember && !group.members.includes(group.defaultMember) && (
                <p className="mc-small mc-muted">Default in file · {group.defaultMember}</p>
              )}
              {(group.includeProxies || group.includeProviders || group.providers.length > 0) && (
                <div className="mc-config__selection">
                  {group.includeProxies && <span>Auto-includes config proxies</span>}
                  {group.includeProviders && <span>Auto-includes providers</span>}
                  {group.providers.length > 0 && <span>Providers · {group.providers.join(', ')}</span>}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  );
}
