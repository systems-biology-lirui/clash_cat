import type { CSSProperties } from 'react';
import { BUILTIN_POLICIES, configMap, policyKey } from '../lib/clashConfig';
import { CONFIG_MAP, configFanPath } from '../lib/geometry';
import { Cat } from './Cat';
import { cx } from './cx';
import { BasketIcon } from './icons';

interface Props {
  map: ReturnType<typeof configMap>;
  active: string;
  onInspect: (id: string) => void;
}

export function ConfigMap({ map, active, onInspect }: Props) {
  const { lanes, groups, nodes } = map;
  const height = lanes.length * CONFIG_MAP.rowHeight;
  const style = { '--mc-config-row-height': `${CONFIG_MAP.rowHeight}px` } as CSSProperties;

  return (
    <section className="mc-config-map" aria-label="Configured routes">
      <div className="mc-config-map__head">
        <h3 className="mc-display mc-h2">Routing map</h3>
        <span className="mc-small mc-muted">Rule counts by target · Dashed lines = DIRECT</span>
      </div>
      {lanes.length === 0 ? <p className="mc-small mc-muted">No routes or policies in file.</p> : (
        <div className="mc-config-map__graph" style={style}>
          <div className="mc-config-map__source">
            <svg viewBox={`0 0 ${CONFIG_MAP.fanWidth} ${height}`} preserveAspectRatio="none" aria-hidden="true">
              {lanes.map((lane, row) => lane.count > 0 && (
                <path
                  key={lane.id}
                  className={cx('mc-config-map__branch', lane.id === policyKey('DIRECT') && 'is-direct', active === lane.id && 'is-active')}
                  d={configFanPath(height, row)}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <div className="mc-config-map__guide">
              <Cat fur="lilac" size={56} glasses whiskers />
              <span className="mc-display">Rules</span>
            </div>
          </div>
          <div className="mc-config-map__lanes">
            {lanes.map((lane) => {
              const { id, name, count, subRule } = lane;
              const direct = id === policyKey('DIRECT');
              const group = subRule ? undefined : groups.get(name);
              const node = subRule ? undefined : nodes.get(name);
              const dialer = node?.via;
              const builtIn = !subRule && BUILTIN_POLICIES.includes(name);
              const selected = active === id;
              const label = name || 'Unknown target';
              const kind = group?.type || node?.type || (subRule ? 'Sub-rule' : builtIn ? 'Built-in' : 'Reference');
              const members = group?.members ?? [];
              const providers = group?.providers ?? [];
              const hasDetails = !!(group || dialer);
              return (
                <div className={cx('mc-config-map__lane', selected && 'is-active', direct && 'is-direct')} key={id}>
                  {count > 0 ? (
                    <button
                      type="button"
                      className="mc-config-map__count"
                      aria-label={`${count} ${count === 1 ? 'rule' : 'rules'} for ${label}`}
                      aria-pressed={selected}
                      onClick={() => onInspect(id)}
                    >
                      <b className="mc-display">{count}</b> <span>{count === 1 ? 'rule' : 'rules'}</span>
                    </button>
                  ) : <span className="mc-config-map__count mc-small mc-muted">0 rules</span>}
                  <span className={cx('mc-config-map__link', count === 0 && 'is-empty')} aria-hidden="true" />
                  <button
                    type="button"
                    className={cx('mc-config-map__target', !!group && 'is-basket')}
                    aria-label={group ? `Inspect group ${label}` : `Inspect target ${label}`}
                    aria-pressed={selected}
                    onClick={() => onInspect(id)}
                  >
                    {group ? <BasketIcon /> : <Cat fur={direct ? 'white' : 'grey'} size={28} mini />}
                    <span className="mc-config-map__label">
                      <strong className="mc-display" title={label}>{label}</strong>
                      <small>{kind}</small>
                    </span>
                    {group && <span className="mc-basket__wicker" aria-hidden="true" />}
                  </button>
                  <span className={cx('mc-config-map__link mc-config-map__member-link', !hasDetails && 'is-empty')} aria-hidden="true" />
                  {hasDetails && (
                    <div className="mc-config-map__members">
                      {members.slice(0, CONFIG_MAP.previewMembers).map((member) => {
                        const nested = groups.has(member);
                        const via = nodes.get(member)?.via;
                        const known = nested || nodes.has(member) || BUILTIN_POLICIES.includes(member);
                        const content = (
                          <>
                            {nested ? <BasketIcon /> : <Cat fur={member === 'DIRECT' ? 'white' : 'grey'} size={20} mini />}
                            <span className="mc-config-map__label">
                              <span title={member}>{member}</span>
                              {via && <small title={via}>Via {via}</small>}
                            </span>
                          </>
                        );
                        return known ? (
                          <button key={member} type="button" className="mc-config-map__member" onClick={() => onInspect(policyKey(member))}>
                            {content}
                          </button>
                        ) : <span key={member} className="mc-config-map__member">{content}</span>;
                      })}
                      {members.length > CONFIG_MAP.previewMembers && (
                        <button
                          type="button"
                          className="mc-config-map__more"
                          aria-label={`All ${members.length} members of ${label}`}
                          onClick={() => onInspect(id)}
                        >+{members.length - CONFIG_MAP.previewMembers}</button>
                      )}
                      {providers.length > 0 && (
                        <button type="button" className="mc-config-map__more" onClick={() => onInspect(id)}>
                          {providers.length} {providers.length === 1 ? 'provider' : 'providers'}
                        </button>
                      )}
                      {group && (group.includeProxies || group.includeProviders) && <span className="mc-small mc-muted">Auto members</span>}
                      {group && members.length === 0 && providers.length === 0 && !group.includeProxies && !group.includeProviders && (
                        <span className="mc-small mc-muted">No members listed</span>
                      )}
                      {dialer && (
                        <button type="button" className="mc-config-map__member" onClick={() => onInspect(policyKey(dialer))}>
                          <span className="mc-config-map__label">Via {dialer}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
