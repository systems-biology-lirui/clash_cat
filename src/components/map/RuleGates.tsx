import type { RoutingView } from '../../lib/derive';
import { routeIsLit } from '../../lib/highlight';
import { shortRuleValue } from '../../lib/rules';
import { COAT_COLORS, RULE_CHIP } from '../../theme';
import type { Highlight } from '../../types';
import { cx } from '../cx';

interface Props {
  view: RoutingView;
  lit: Highlight | null;
  isRule: boolean;
  onHover: (spot: Highlight) => void;
  onUnhover: (spot: Highlight) => void;
}

/**
 * One small card per rule, between the Rules cat and the baskets: the rule's
 * number (same as in the rule list) and a short value. The port dot on the
 * right is the colour of the cat the rule sends traffic to. Rules that catch
 * nothing fade; outside Rule mode all gates fade (rules are skipped).
 */
export function RuleGates({ view, lit, isRule, onHover, onUnhover }: Props) {
  return (
    <>
      {view.gates.map((gate) => {
        const { rule } = gate;
        const n = gate.index + 1;
        const policy = view.policyById[rule.target];
        const color = policy ? COAT_COLORS[policy.node.fur].band : '#B9B2CB';
        const chip = RULE_CHIP[rule.type] ?? { bg: '#EEEDF2', ink: '#4A4560' };
        const spot: Highlight = { kind: 'rule', id: rule.id };
        const isLit =
          !!lit && ((lit.kind === 'rule' && lit.id === rule.id) || gate.routes.some((route) => routeIsLit(route, lit)));
        const flowing = isRule && gate.width > 0;
        return (
          <div
            key={rule.id}
            className={cx('mc-gate', rule.custom && 'is-custom', isLit && 'is-lit')}
            style={{
              top: gate.y - gate.height / 2,
              height: gate.height,
              opacity: !isRule ? 0.3 : flowing ? 1 : 0.5,
            }}
            title={`#${n} ${rule.type}${rule.value ? `,${rule.value}` : ''} → ${policy?.name ?? rule.target}`}
            onMouseEnter={() => onHover(spot)}
            onMouseLeave={() => onUnhover(spot)}
          >
            <span className="mc-gate__num" style={{ background: chip.bg, color: chip.ink }}>
              {n}
            </span>
            <span className="mc-gate__value">{shortRuleValue(rule)}</span>
            <span
              className="mc-gate__port"
              style={{ borderColor: color, background: flowing ? color : '#FFFFFF' }}
              aria-hidden="true"
            />
          </div>
        );
      })}
    </>
  );
}
