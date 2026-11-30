import { FUR_SCALE } from '../theme';
import { Paw } from './icons';

/** SVG filter that roughens edges so cats look fluffy. Rendered once in <App>. */
export function FurFilter({ scale = FUR_SCALE }: { scale?: number }) {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <filter id="mc-fur" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={scale} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

/** Big soft paw prints in the page background. */
export function BackgroundPaws() {
  return (
    <>
      <span className="mc-deco" style={{ right: 60, top: -20, transform: 'rotate(18deg)' }}>
        <Paw color="#E6DDF8" size={150} />
      </span>
      <span className="mc-deco" style={{ right: 230, top: 70, transform: 'rotate(-12deg)' }}>
        <Paw color="#EEE7FB" size={90} />
      </span>
      <span className="mc-deco" style={{ left: 120, bottom: -30, transform: 'rotate(-24deg)' }}>
        <Paw color="#FBE3D6" size={120} />
      </span>
    </>
  );
}
