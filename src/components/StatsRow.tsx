import { formatRate } from '../lib/encodings';
import type { RoutingView } from '../lib/derive';
import { ACCENTS } from '../theme';
import { Paw } from './icons';

/** Demo only: upload is shown as a fixed share of download. */
const UPLOAD_SHARE = 0.07;

export function StatsRow({ view }: { view: RoutingView }) {
  const working = view.loads.filter((load) => load.routes.length > 0).length;
  const stats = [
    { label: 'Upload', value: formatRate(view.totalKBps * UPLOAD_SHARE), accent: ACCENTS.lilac },
    { label: 'Download', value: formatRate(view.totalKBps), accent: ACCENTS.green },
    { label: 'Websites', value: String(view.routes.length), accent: ACCENTS.orange },
    { label: 'Cats working', value: `${working} / ${view.loads.length}`, accent: ACCENTS.pink },
  ];

  return (
    <section aria-label="Traffic" className="mc-stats">
      {stats.map((stat) => (
        <div key={stat.label} className="mc-stat">
          <span className="mc-stat__icon" style={{ background: stat.accent.soft }} aria-hidden="true">
            <Paw color={stat.accent.main} />
          </span>
          <div className="mc-stat__text">
            <span className="mc-stat__label">{stat.label}</span>
            <span className="mc-display mc-stat__value">{stat.value}</span>
          </div>
        </div>
      ))}
    </section>
  );
}
