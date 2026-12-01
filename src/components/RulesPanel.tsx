import type { Dispatch } from 'react';
import { DIRECT_ID } from '../data/demo';
import type { RoutingView } from '../lib/derive';
import { activeHighlight, routeIsLit } from '../lib/highlight';
import { matchRule, normalizeHost, resolvePolicy } from '../lib/rules';
import type { Action, AppState } from '../state/reducer';
import { COAT_COLORS, RULE_CHIP } from '../theme';
import { Cat } from './Cat';
import { cx } from './cx';
import { ArrowIcon, CloseIcon, SearchIcon } from './icons';

interface Props {
  view: RoutingView;
  state: AppState;
  dispatch: Dispatch<Action>;
}

/**
 * Ordered rule list (custom rules on top), each with the group it sends traffic
 * to, plus a one-line rule tester: domain -> rule -> group -> cat.
 * Numbers match the gate cards on the map.
 */
export function RulesPanel({ view, state, dispatch }: Props) {
  const isRule = state.mode === 'rule';
  const lit = activeHighlight(state.hover, state.focus, state.mode, false);

  const host = normalizeHost(state.testHost);
  const test = host ? matchRule(view.rules, host) : null;
  const testPolicy = test ? view.policyById[resolvePolicy(state.mode, test.rule)] : undefined;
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
            {state.mode === 'global' ? `Skipped · all via ${view.bypass?.name ?? 'Proxy'}` : 'Skipped · all direct'}
          </span>
        )}
      </div>

      <ol className="mc-rule-list">
        {view.rules.map((rule, i) => {
          const policy = view.policyById[rule.target];
          const node = policy?.node;
          const hits = view.ruleHits[rule.id] ?? 0;
          const gateRoutes = view.gates[i]?.routes ?? [];
          const highlighted =
            isRule && !!lit && ((lit.kind === 'rule' && lit.id === rule.id) || gateRoutes.some((route) => routeIsLit(route, lit)));
          const chip = RULE_CHIP[rule.type] ?? { bg: '#EEEDF2', ink: '#4A4560' };
          const spot = { kind: 'rule', id: rule.id } as const;
          return (
            <li
              key={rule.id}
              className={cx('mc-rule', rule.custom && 'is-custom', highlighted && 'is-highlighted', !isRule && 'is-muted')}
              onMouseEnter={() => dispatch({ type: 'hover', spot })}
              onMouseLeave={() => dispatch({ type: 'unhover', spot })}
            >
              <span className="mc-rule__index">{i + 1}</span>
              <span className="mc-rule__type" style={{ background: chip.bg, color: chip.ink }}>
                {rule.type}
              </span>
              <span className="mc-rule__value">{rule.type === 'MATCH' ? 'everything else' : rule.value}</span>
              <span className="mc-rule__target">
                {node && (
                  <span
                    className={cx('mc-dot', node.id === DIRECT_ID && 'is-direct')}
                    style={{ background: COAT_COLORS[node.fur].band }}
                    aria-hidden="true"
                  />
                )}
                <select
                  className="mc-select"
                  aria-label={`Group for rule ${i + 1}`}
                  value={rule.target}
                  disabled={!isRule}
                  onChange={(e) => dispatch({ type: 'setRuleTarget', ruleId: rule.id, policy: e.target.value })}
                >
                  {view.policies.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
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
        {test && testPolicy && (
          <span className="mc-tester__result">
            <ArrowIcon />
            <span className="mc-pill">{testLabel}</span>
            <ArrowIcon />
            <span className="mc-pill mc-pill--wicker">{testPolicy.name}</span>
            <Cat fur={testPolicy.node.fur} size={24} mini />
            <span className="mc-display mc-tester__node">{testPolicy.node.name}</span>
          </span>
        )}
      </div>
    </section>
  );
}
