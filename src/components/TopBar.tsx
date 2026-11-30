import type { Mode } from '../types';
import { cx } from './cx';

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'rule', label: 'Rule' },
  { id: 'global', label: 'Global' },
  { id: 'direct', label: 'Direct' },
];

interface Props {
  mode: Mode;
  systemProxy: boolean;
  onMode: (mode: Mode) => void;
  onToggleSystemProxy: () => void;
}

export function TopBar({ mode, systemProxy, onMode, onToggleSystemProxy }: Props) {
  return (
    <header className="mc-topbar">
      <h1 className="mc-display mc-title">Routing</h1>
      <div className="mc-topbar__controls">
        <div role="group" aria-label="Proxy mode" className="mc-segmented">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('mc-segmented__btn', item.id === mode && 'is-on')}
              aria-pressed={item.id === mode}
              onClick={() => onMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="mc-switch" aria-pressed={systemProxy} onClick={onToggleSystemProxy}>
          <span className={cx('mc-switch__track', systemProxy && 'is-on')} aria-hidden="true">
            <span className="mc-switch__knob" />
          </span>
          <span>System proxy</span>
        </button>
      </div>
    </header>
  );
}
