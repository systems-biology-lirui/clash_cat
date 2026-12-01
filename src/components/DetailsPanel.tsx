import type { Dispatch } from 'react';
import { DIRECT_ID, GROUPS } from '../data/demo';
import type { NodeLoad, PolicyView, RoutingView, SiteRoute } from '../lib/derive';
import { formatRate } from '../lib/encodings';
import { groupsUsing } from '../lib/policies';
import type { Action, AppState } from '../state/reducer';
import { COAT_COLORS } from '../theme';
import type { Highlight, Mode, ProxyNode } from '../types';
import { Cat } from './Cat';
import { cx } from './cx';
import { SignalBars, SiteIcon } from './icons';

interface Props {
  view: RoutingView;
  state: AppState;
  dispatch: Dispatch<Action>;
}

type PanelProps = Props & { isRule: boolean };

/** "#3 DOMAIN-SUFFIX" in Rule mode; GLOBAL / DIRECT when rules are skipped. */
function ruleText(route: SiteRoute, mode: Mode, withValue = false): string {
  if (mode === 'global') return 'GLOBAL';
  if (mode === 'direct') return 'DIRECT';
  const match = route.match;
  if (!match) return 'DIRECT';
  const value = withValue && match.rule.value ? `, ${match.rule.value}` : '';
  return `#${match.index + 1} ${match.rule.type}${value}`;
}

const countLabel = (n: number) => (n === 1 ? '1 website' : `${n} websites`);

/**
 * Right-hand card. Shows what is focused on the map:
 * nothing -> traffic per cat, a website, a cat, or a group (basket).
 */
export function DetailsPanel({ view, state, dispatch }: Props) {
  const isRule = state.mode === 'rule';
  const focus = state.focus;
  const site = focus?.kind === 'site' ? view.routeBySite[focus.id] : undefined;
  const load = focus?.kind === 'node' ? view.loadById[focus.id] : undefined;
  const group = focus?.kind === 'group' ? view.policyById[focus.id] : undefined;
  const panelProps: PanelProps = { view, state, dispatch, isRule };

  return (
    <aside aria-label="Details" className="mc-card mc-details">
      {site ? (
        <SiteDetails route={site} {...panelProps} />
      ) : load ? (
        <NodeDetails load={load} {...panelProps} />
      ) : group?.group ? (
        <GroupDetails policy={group} {...panelProps} />
      ) : (
        <Overview {...panelProps} />
      )}

      <div className="mc-details__actions">
        <button type="button" className="mc-btn mc-btn--primary" onClick={() => dispatch({ type: 'setTesting', testing: true })}>
          {state.testing ? 'Testing…' : 'Test latency'}
        </button>
        <button type="button" className="mc-btn mc-btn--ghost" onClick={() => dispatch({ type: 'resetRules' })}>
          Reset rules
        </button>
      </div>
    </aside>
  );
}

function Overview({ view, dispatch }: PanelProps) {
  const max = Math.max(0, ...view.loads.map((load) => load.kbps));
  return (
    <div className="mc-stack">
      <h2 className="mc-display mc-h2 mc-h2--spaced">Traffic by cat</h2>
      {view.loads.map((load) => {
        const { node, kbps } = load;
        const pct = max > 0 ? Math.max(kbps > 0 ? 4 : 0, Math.round((100 * kbps) / max)) : 0;
        const spot: Highlight = { kind: 'node', id: node.id };
        return (
          <button
            key={node.id}
            type="button"
            className="mc-list-btn mc-list-btn--tall"
            aria-label={`${node.name}, ${kbps > 0 ? formatRate(kbps) : 'napping'}`}
            onClick={() => dispatch({ type: 'setFocus', focus: { kind: 'node', id: node.id } })}
            onMouseEnter={() => dispatch({ type: 'hover', spot })}
            onMouseLeave={() => dispatch({ type: 'unhover', spot })}
          >
            <Cat fur={node.fur} size={30} mini sleeping={kbps === 0} />
            <span className="mc-bar-row">
              <span className="mc-bar-row__top">
                <span className="mc-bar-row__name">{node.name}</span>
                <span className="mc-bar-row__value">{kbps > 0 ? formatRate(kbps) : 'Napping'}</span>
              </span>
              <span className="mc-bar">
                <span className="mc-bar__fill" style={{ width: `${pct}%`, background: COAT_COLORS[node.fur].band }} />
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SiteDetails({ route, view, state, dispatch, isRule }: PanelProps & { route: SiteRoute }) {
  const coat = COAT_COLORS[route.node.fur];
  const policy = view.policyById[route.policy];
  const groupLabel = route.policy === DIRECT_ID ? 'DIRECT' : `${policy?.name ?? route.policy} → ${route.node.name}`;
  return (
    <div className="mc-stack mc-stack--lg">
      <div className="mc-details__head">
        <span className="mc-avatar" style={{ background: coat.soft }} aria-hidden="true">
          <SiteIcon kind={route.site.kind} color={coat.ink} size={24} />
        </span>
        <div className="mc-details__title">
          <span className="mc-eyebrow">Website</span>
          <span className="mc-display mc-details__name">{route.site.host}</span>
        </div>
      </div>

      <div className="mc-tiles">
        <div className="mc-tile mc-tile--wide">
          <span className="mc-tile__label">Rule</span>
          <span className="mc-tile__mono">{ruleText(route, state.mode, true)}</span>
        </div>
        <div className="mc-tile mc-tile--wide">
          <span className="mc-tile__label">Group</span>
          <span className="mc-strong">{groupLabel}</span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Traffic</span>
          <span className="mc-display mc-tile__value">{formatRate(route.kbps)}</span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Latency</span>
          <span className="mc-tile__row">
            <SignalBars ms={route.node.latencyMs} />
            <span className="mc-display mc-tile__value">{route.node.latencyMs} ms</span>
          </span>
        </div>
      </div>

      <div className="mc-stack">
        <span className="mc-subhead">Route via</span>
        <div role="group" aria-label="Route via" className="mc-routes">
          {view.policies.map((option) => {
            const on = option.id === route.policy;
            return (
              <button
                key={option.id}
                type="button"
                className={cx('mc-route', on && 'is-on')}
                aria-pressed={on}
                aria-label={`Route via ${option.name}`}
                disabled={!isRule}
                onClick={() => dispatch({ type: 'reroute', siteId: route.site.id, policy: option.id })}
              >
                <Cat fur={option.node.fur} size={24} mini />
                <span>{option.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NodeDetails({ load, state, dispatch }: PanelProps & { load: NodeLoad }) {
  const { node, routes } = load;
  const groups = groupsUsing(node.id, GROUPS, state.selected);
  const workingFor = node.id === DIRECT_ID ? 'DIRECT' : groups.length ? groups.join(' · ') : 'No group right now';
  return (
    <div className="mc-stack mc-stack--lg">
      <div className="mc-details__head">
        <Cat fur={node.fur} size={60} blink collar={COAT_COLORS[node.fur].band} sleeping={routes.length === 0} />
        <div className="mc-details__title">
          <span className="mc-display mc-details__name mc-details__name--lg">{node.name}</span>
          <span className="mc-small mc-muted mc-bold">{node.breed}</span>
        </div>
      </div>

      <div className="mc-tiles">
        <div className="mc-tile">
          <span className="mc-tile__label">Latency</span>
          <span className="mc-tile__row">
            <SignalBars ms={node.latencyMs} />
            <span className="mc-display mc-tile__value">{node.latencyMs} ms</span>
          </span>
        </div>
        <div className="mc-tile">
          <span className="mc-tile__label">Traffic</span>
          <span className="mc-display mc-tile__value">{formatRate(load.kbps)}</span>
        </div>
        <div className="mc-tile mc-tile--wide">
          <span className="mc-tile__label">Working for</span>
          <span className="mc-strong">{workingFor}</span>
        </div>
      </div>

      <div className="mc-stack mc-stack--sm">
        <span className="mc-subhead">{countLabel(routes.length)}</span>
        {routes.length === 0 && <p className="mc-empty">Napping. No websites right now.</p>}
        {routes.map((route) => (
          <button
            key={route.site.id}
            type="button"
            className="mc-list-btn"
            onClick={() => dispatch({ type: 'focusSite', siteId: route.site.id })}
          >
            <span className="mc-list-btn__text">
              <span className="mc-list-btn__title">{route.site.host}</span>
              <span className="mc-list-btn__meta">{ruleText(route, state.mode)}</span>
            </span>
            <span className="mc-list-btn__value">{formatRate(route.kbps)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function GroupDetails({ policy, view, dispatch }: PanelProps & { policy: PolicyView }) {
  const group = policy.group;
  if (!group) return null;
  const members = group.members
    .map((id) => view.loadById[id]?.node)
    .filter((node): node is ProxyNode => node !== undefined)
    .sort((a, b) => a.latencyMs - b.latencyMs);
  const sites = [...policy.routes].sort((a, b) => b.kbps - a.kbps);
  return (
    <div className="mc-stack mc-stack--lg">
      <div className="mc-details__head">
        <span className="mc-avatar mc-avatar--basket" aria-hidden="true">
          <Cat fur={policy.node.fur} size={32} mini />
        </span>
        <div className="mc-details__title">
          <span className="mc-eyebrow">Group</span>
          <span className="mc-display mc-details__name mc-details__name--lg">{group.name}</span>
        </div>
      </div>

      <div className="mc-stack mc-stack--sm">
        <span className="mc-subhead">Cats</span>
        {members.map((node) => {
          const on = policy.node.id === node.id;
          return (
            <button
              key={node.id}
              type="button"
              className={cx('mc-member', on && 'is-on')}
              aria-pressed={on}
              aria-label={`Use ${node.name} for ${group.name}`}
              onClick={() => dispatch({ type: 'selectMember', groupId: group.id, nodeId: node.id })}
            >
              <Cat fur={node.fur} size={30} mini sleeping={!on} />
              <span className="mc-member__name">{node.name}</span>
              <SignalBars ms={node.latencyMs} />
              <span className="mc-member__ms">{node.latencyMs} ms</span>
              {on && <span className="mc-tag">In use</span>}
            </button>
          );
        })}
      </div>

      <div className="mc-stack mc-stack--sm">
        <span className="mc-subhead">{countLabel(sites.length)}</span>
        {sites.length === 0 && <p className="mc-empty">No websites right now.</p>}
        {sites.map((route) => (
          <button
            key={route.site.id}
            type="button"
            className="mc-list-btn mc-list-btn--short"
            onClick={() => dispatch({ type: 'focusSite', siteId: route.site.id })}
          >
            <span className="mc-list-btn__title mc-grow">{route.site.host}</span>
            <span className="mc-list-btn__value">{formatRate(route.kbps)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
