import type { NavId } from '../state/reducer';
import { ACCENTS } from '../theme';
import { Cat } from './Cat';
import { cx } from './cx';
import { Paw } from './icons';

const NAV: Array<{ id: NavId; label: string; color: string }> = [
  { id: 'routing', label: 'Routing', color: ACCENTS.lilac.main },
  { id: 'live', label: 'Live', color: ACCENTS.green.main },
  { id: 'config', label: 'Config', color: ACCENTS.violet.main },
  { id: 'proxies', label: 'Proxies', color: ACCENTS.green.main },
  { id: 'rules', label: 'Rules', color: ACCENTS.orange.main },
  { id: 'logs', label: 'Logs', color: ACCENTS.pink.main },
  { id: 'settings', label: 'Settings', color: ACCENTS.violet.main },
];

interface Props {
  nav: NavId;
  onNav: (nav: NavId) => void;
}

/** Routing and Config have pages; the other items are placeholders. */
export function Sidebar({ nav, onNav }: Props) {
  return (
    <nav aria-label="Main" className="mc-sidebar">
      <div className="mc-brand">
        <Cat fur="lilac" size={48} blink className="mc-breathe" />
        <div className="mc-brand__text">
          <span className="mc-display mc-brand__name">Meow Clash</span>
          <span className="mc-small mc-muted">v0.5</span>
        </div>
      </div>

      <div className="mc-nav">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx('mc-nav__item', item.id === nav && 'is-current')}
            aria-current={item.id === nav ? 'page' : undefined}
            onClick={() => onNav(item.id)}
          >
            <Paw color={item.color} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {nav !== 'config' && nav !== 'live' && (
        <div className="mc-profile">
          <span className="mc-eyebrow">Profile</span>
          <span className="mc-profile__name">[YOUR PROFILE NAME]</span>
          <span className="mc-small mc-muted">Updated 2h ago</span>
        </div>
      )}
    </nav>
  );
}
