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

export function LaptopIcon({ size = 30 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#5B3FB0"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="5" width="16" height="11" rx="2" />
      <path d="M2 19h20" />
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

/** Three lines of growing width: legend for "width = traffic". */
export function WidthIcon() {
  return (
    <svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">
      <path d="M2 3h26" stroke="#B9A8EC" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2 8h26" stroke="#B9A8EC" strokeWidth="3" strokeLinecap="round" />
      <path d="M2 13.5h26" stroke="#B9A8EC" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** Green / orange / red dots: legend for "speed & colour = latency". */
export function ToneDotsIcon() {
  return (
    <svg aria-hidden="true" width="30" height="16" viewBox="0 0 30 16">
      <circle cx="6" cy="8" r="4" fill="#3FA57F" />
      <circle cx="15" cy="8" r="4" fill="#F29A4A" />
      <circle cx="24" cy="8" r="4" fill="#E2607A" />
    </svg>
  );
}

/** Plug + arrow: legend for "drag a site onto a cat". */
export function DragIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#625A78" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="19" cy="12" r="2.5" />
      <path d="M16 12H5M9 7l-5 5 5 5" />
    </svg>
  );
}
