import { useState } from 'react';
import { BUILTIN_POLICIES, type ClashConfig } from '../lib/clashConfig';
import { RULE_CHIP } from '../theme';
import { Cat } from './Cat';
import { cx } from './cx';
import { ArrowIcon } from './icons';

export function ConfigPreview({ name, config }: { name: string; config: ClashConfig }) {
  const { groups, nodes, rules, mode } = config;
  const counts = [
    [rules.length, 'rule'],
    [groups.length, 'group'],
    [nodes.length, 'node'],
    [config.providers.length, 'provider'],
  ] as const;
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState(groups[0]?.name ?? rules[0]?.target ?? nodes[0]?.name ?? 'DIRECT');
  const [ruleNum, setRuleNum] = useState<number | null>(null);
  const selectedRule = rules.find((rule) => rule.num === ruleNum);
  const subRule = selectedRule?.type === 'SUB-RULE';
  const groupByName = new Map(groups.map((group) => [group.name, group]));
  const nodeByName = new Map(nodes.map((node) => [node.name, node]));
  const group = subRule ? undefined : groupByName.get(target);
  const node = subRule ? undefined : nodeByName.get(target);
  const builtIn = !subRule && BUILTIN_POLICIES.includes(target);
  let policyType = 'Unresolved target';
  if (group) policyType = group.type || 'Group';
  else if (node) policyType = node.type || 'Node';
  else if (subRule) policyType = 'Sub-rule';
  else if (builtIn) policyType = 'Built-in';
  const otherTargets = [...new Set(rules.map((rule) => rule.target))].filter(
    (name) => name && !groupByName.has(name) && !nodeByName.has(name) && !BUILTIN_POLICIES.includes(name),
  );
  const search = query.trim().toLowerCase();
  const visibleRules = rules.filter(({ num, type, value, target, options }) =>
    ['#' + num, type, value, target, ...options].some((field) => field.toLowerCase().includes(search)),
  );

  function inspectPolicy(name: string) {
    setTarget(name);
    setRuleNum(null);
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
        {counts.map(([count, label]) => <span key={label}>{count} {label}{count === 1 ? '' : 's'}</span>)}
      </div>

      <div className="mc-config__map">
        <section className="mc-config__column" aria-labelledby="config-rules">
          <h3 className="mc-display mc-h2 mc-h2--sm" id="config-rules">Rules</h3>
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
                      onClick={() => {
                        setRuleNum(rule.num);
                        setTarget(rule.target);
                      }}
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
          ) : <p className="mc-small mc-muted">{query ? 'No matching rules' : 'No rules in file'}</p>}
        </section>

        <span className="mc-config__arrow" aria-hidden="true"><ArrowIcon /></span>

        <section className="mc-config__column" aria-labelledby="config-policy">
          <h3 className="mc-display mc-h2 mc-h2--sm" id="config-policy">Policy</h3>
          <select
            className="mc-config__field"
            aria-label="Inspect policy"
            value={target}
            onChange={(event) => inspectPolicy(event.currentTarget.value)}
          >
            {!target && <option value="" disabled>Unknown</option>}
            {groups.length > 0 && (
              <optgroup label="Groups">
                {groups.map((item) => <option key={item.name}>{item.name}</option>)}
              </optgroup>
            )}
            {nodes.length > 0 && (
              <optgroup label="Nodes">
                {nodes.map((item) => <option key={item.name}>{item.name}</option>)}
              </optgroup>
            )}
            <optgroup label="Built-in">
              {BUILTIN_POLICIES.filter((name) => !groupByName.has(name) && !nodeByName.has(name)).map(
                (name) => <option key={name}>{name}</option>,
              )}
            </optgroup>
            {otherTargets.length > 0 && (
              <optgroup label="Other targets">
                {otherTargets.map((name) => <option key={name}>{name}</option>)}
              </optgroup>
            )}
          </select>
          <div className={cx('mc-config__policy', !!group && 'mc-basket mc-config__basket')}>
            {!group && <Cat fur={target === 'DIRECT' ? 'white' : 'grey'} size={48} whiskers />}
            <strong className="mc-display">{target || 'Unknown target'}</strong>
            <span className="mc-small mc-muted">{policyType}</span>
            {group && <span className="mc-basket__wicker" aria-hidden="true" />}
          </div>
          {selectedRule && (
            <div className="mc-config__selection">
              <strong className="mc-strong">#{selectedRule.num} {selectedRule.type}</strong>
              {selectedRule.value && <code>{selectedRule.value}</code>}
              {selectedRule.options.length > 0 && <code>{selectedRule.options.join(', ')}</code>}
            </div>
          )}
        </section>

        <span className="mc-config__arrow" aria-hidden="true"><ArrowIcon /></span>

        <section className="mc-config__column" aria-labelledby="config-members">
          <h3 className="mc-display mc-h2 mc-h2--sm" id="config-members">Members</h3>
          {group ? (
            <>
              <div className="mc-config__members">
                {group.members.map((member) => {
                  const memberGroup = groupByName.has(member);
                  const memberNode = nodeByName.get(member);
                  const memberBuiltIn = BUILTIN_POLICIES.includes(member);
                  let kind = 'Reference';
                  if (memberGroup) kind = 'Group';
                  else if (memberNode) kind = memberNode.type || 'Node';
                  else if (memberBuiltIn) kind = 'Built-in';
                  const label = (
                    <>
                      {!memberGroup && <Cat fur={member === 'DIRECT' ? 'white' : 'grey'} size={22} mini />}
                      <span>{member}</span>
                      <span className="mc-small mc-muted">{kind}{member === group.defaultMember ? ' · Default' : ''}</span>
                    </>
                  );
                  return memberGroup || memberNode || memberBuiltIn ? (
                    <button key={member} type="button" className="mc-config__member" onClick={() => inspectPolicy(member)}>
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
          ) : <p className="mc-small mc-muted">Select a group to see its members.</p>}
        </section>
      </div>
    </section>
  );
}
