import { signalBars } from '../lib/encodings';
import type { SiteKind } from '../types';

/** Small inline SVG icons. All decorative (aria-hidden); label the button instead. */

export function Paw({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" style={{ flex: 'none' }}>
      <g fill={color}>
        <ellipse cx="32" cy="42" rx="14" ry="12" />
        <circle cx="13" cy="25" r="6" />
        <circle cx="24" cy="14" r="6" />
        <circle cx="40" cy="14" r="6" />
        <circle cx="51" cy="25" r="6" />
      </g>
    </svg>
  );
}

/** "You": a laptop with a little cat on the screen. */
export function LaptopCat() {
  return (
    <svg aria-hidden="true" width="64" height="56" viewBox="0 0 64 56">
      <rect x="8" y="4" width="48" height="34" rx="7" fill="#9C88D8" />
      <rect x="12" y="8" width="40" height="26" rx="4" fill="#F7F3FE" />
      <path d="M24 29 L25 16 L31 21 Z" fill="#C9BCEB" />
      <path d="M40 29 L39 16 L33 21 Z" fill="#C9BCEB" />
      <ellipse cx="32" cy="25" rx="9" ry="7" fill="#C9BCEB" />
      <circle cx="28.5" cy="24.5" r="1.4" fill="#2A2340" />
      <circle cx="35.5" cy="24.5" r="1.4" fill="#2A2340" />
      <rect x="2" y="40" width="60" height="9" rx="4.5" fill="#C9BCEB" />
      <rect x="26" y="40" width="12" height="3" rx="1.5" fill="#9C88D8" />
    </svg>
  );
}

/** Signal-strength bars for a latency (3 = fast, 2 = ok, 1 = slow). */
export function SignalBars({ ms, bars }: { ms?: number; bars?: 1 | 2 | 3 }) {
  const n = bars ?? signalBars(ms ?? 0);
  const on = '#2A2340';
  const off = '#D9CEF3';
  return (
    <svg aria-hidden="true" width="14" height="12" viewBox="0 0 14 12" style={{ flex: 'none' }}>
      <rect x="0" y="8" width="3" height="4" rx="1" fill={on} />
      <rect x="5" y="4" width="3" height="8" rx="1" fill={n >= 2 ? on : off} />
      <rect x="10" y="0" width="3" height="12" rx="1" fill={n >= 3 ? on : off} />
    </svg>
  );
}

const SITE_ICONS: Record<SiteKind | 'more' | 'less', string> = {
  web: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
  ai: 'M12 3v4M12 17v4M3 12h4M17 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M6.5 17.5L9 15M15 9l2.5-2.5',
  code: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
  paper: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  video: 'M4 6h16v12H4zM10 9.5v5l4.5-2.5z',
  chat: 'M5 6h14v9H10l-4 3v-3H5z',
  music: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0zM20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
  shop: 'M5 8h14l-1.5 12h-11zM9 8V6a3 3 0 0 1 6 0v2',
  more: 'M5 12h2M11 12h2M17 12h2',
  less: 'M6 15l6-6 6 6',
};

/** Line icon for a kind of website, or for the "+N more" / "Show less" pills. */
export function SiteIcon({ kind, color, size = 16 }: { kind: SiteKind | 'more' | 'less'; color: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={SITE_ICONS[kind]} />
    </svg>
  );
}

export function ArrowIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#9C88D8"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function CloseIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function SearchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#625A78" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  );
}

/** Legend: three lines of growing width = traffic. */
export function WidthIcon() {
  return (
    <svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">
      <path d="M2 3h26" stroke="#B9A8EC" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2 8h26" stroke="#B9A8EC" strokeWidth="3" strokeLinecap="round" />
      <path d="M2 13.5h26" stroke="#B9A8EC" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** Legend: two cats sitting on a basket rim. */
export function BasketIcon() {
  return (
    <svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">
      <path d="M2 12h26" stroke="#EADDCD" strokeWidth="6" strokeLinecap="round" />
      <circle cx="8" cy="7" r="4" fill="#B8B2C6" />
      <circle cx="22" cy="7" r="4" fill="#3B3548" />
    </svg>
  );
}

/** Legend: dashed band = DIRECT. */
export function DashedIcon() {
  return (
    <svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">
      <path d="M2 8h26" stroke="#B9B2CB" strokeWidth="4" strokeDasharray="6 4" />
    </svg>
  );
}

/** Legend: plug + arrow = drag a site onto a basket. */
export function DragIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#625A78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="19" cy="12" r="2.5" />
      <path d="M16 12H5M9 7l-5 5 5 5" />
    </svg>
  );
}
