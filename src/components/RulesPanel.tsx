import type { Dispatch } from 'react';
import type { RoutingView } from '../lib/derive';
import { matchRule, normalizeHost, resolveNodeId } from '../lib/rules';
import type { Action, AppState } from '../state/reducer';
import { RULE_CHIP } from '../theme';
import type { ProxyNode } from '../types';
import { Cat } from './Cat';
import { cx } from './cx';
import { ArrowIcon, CloseIcon, SearchIcon } from './icons';

interface Props {
  view: RoutingView;
  state: AppState;
  nodes: ProxyNode[];
  dispatch: Dispatch<Action>;
}

/** Ordered rule list (custom rules on top) plus a one-line rule tester. */
export function RulesPanel({ view, state, nodes, dispatch }: Props) {
  const isRule = state.mode === 'rule';
  const fallback = nodes[0];
  const nodeOf = (id: string): ProxyNode | undefined => view.loadById[id]?.node ?? fallback;

  const focusSiteRuleId =
    state.focus?.kind === 'site' ? view.routeBySite[state.focus.id]?.match?.rule.id : undefined;
  const focusNodeId = state.focus?.kind === 'node' ? state.focus.id : undefined;

  const host = normalizeHost(state.testHost);
  const test = host ? matchRule(view.rules, host) : null;
  const testNode = test ? nodeOf(resolveNodeId(state.mode, test.rule, state.globalNodeId)) : undefined;
  const testLabel = test
    ? isRule
      ? `#${test.index + 1} ${test.rule.type}`
      : state.mode === 'global'
        ? 'GLOBAL'
        : 'DIRECT'
    : '';

  return (
    <section aria-label="Rules" className="mc-card mc-rules">
      <div className="mc-rules__head">
        <h2 className="mc-display mc-h2">Rules</h2>
        {!isRule && (
          <span className="mc-pill">
            {state.mode === 'global' ? `Skipped · all via ${nodeOf(state.globalNodeId)?.name ?? ''}` : 'Skipped · all direct'}
          </span>
        )}
      </div>

      <ol className="mc-rule-list">
        {view.rules.map((rule, i) => {
          const target = nodeOf(rule.target);
          const hits = view.ruleHits[rule.id] ?? 0;
          const highlighted = isRule && (rule.id === focusSiteRuleId || (!!focusNodeId && rule.target === focusNodeId));
          const chip = RULE_CHIP[rule.type] ?? { bg: '#EEEDF2', ink: '#4A4560' };
          return (
            <li
              key={rule.id}
              className={cx('mc-rule', rule.custom && 'is-custom', highlighted && 'is-highlighted', !isRule && 'is-muted')}
            >
              <span className="mc-rule__index">{i + 1}</span>
              <span className="mc-rule__type" style={{ background: chip.bg, color: chip.ink }}>
                {rule.type}
              </span>
              <span className="mc-rule__value">{rule.type === 'MATCH' ? 'everything else' : rule.value}</span>
              <span className="mc-rule__target">
                {target && <Cat fur={target.fur} size={24} mini />}
                <select
                  className="mc-select"
                  aria-label={`Cat for rule ${i + 1}`}
                  value={rule.target}
                  disabled={!isRule}
                  onChange={(e) => dispatch({ type: 'setRuleTarget', ruleId: rule.id, nodeId: e.target.value })}
                >
                  {nodes.map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.name}
                    </option>
                  ))}
                </select>
              </span>
              <span className="mc-rule__hits">{isRule ? `${hits} ${hits === 1 ? 'site' : 'sites'}` : '—'}</span>
              {rule.custom && (
                <button
                  type="button"
                  className="mc-icon-btn"
                  aria-label={`Remove rule ${i + 1}`}
                  onClick={() => dispatch({ type: 'removeRule', ruleId: rule.id })}
                >
                  <CloseIcon />
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mc-tester">
        <span className="mc-search">
          <SearchIcon />
          <input
            className="mc-search__input"
            type="text"
            aria-label="Test a domain"
            placeholder="Test a domain"
            autoComplete="off"
            spellCheck={false}
            value={state.testHost}
            onChange={(e) => dispatch({ type: 'setTestHost', host: e.target.value })}
          />
        </span>
        {test && testNode && (
          <span className="mc-tester__result">
            <ArrowIcon />
            <span className="mc-pill">{testLabel}</span>
            <ArrowIcon />
            <Cat fur={testNode.fur} size={24} mini />
            <span className="mc-display mc-tester__node">{testNode.name}</span>
          </span>
        )}
      </div>
    </section>
  );
}
