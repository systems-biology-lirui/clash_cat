import type { CSSProperties } from 'react';
import { FURS } from '../theme';
import type { Fur } from '../types';
import { cx } from './cx';

export interface CatProps {
  fur: Fur;
  /** Width and height in px. All parts are drawn in % so any size works. */
  size: number;
  /** Small icon version: no fur filter, no whiskers. */
  mini?: boolean;
  /** Closed eyes. */
  sleeping?: boolean;
  /** Collar colour; also adds a little bell. */
  collar?: string;
  whiskers?: boolean;
  blush?: boolean;
  /** Round glasses: the Rules cat reads the rule list. */
  glasses?: boolean;
  blink?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * The cat face used everywhere: policy cats, member heads, courier kittens,
 * the Rules cat, the logo and list icons. Pure CSS shapes (see `.mc-cat*` in
 * styles.css); colours come from `FURS`.
 */
export function Cat({ fur, size, mini, sleeping, collar, whiskers, blush, glasses, blink, className, style }: CatProps) {
  const palette = FURS[fur];
  const furFilter = mini ? undefined : 'url(#mc-fur)';
  const inner = palette.inner ?? '#FFB3C1';
  const whiskerColor = palette.whisker ?? 'rgba(42,35,64,0.4)';
  const eyeClass = cx('mc-cat__eye', sleeping && 'is-sleeping', blink && !sleeping && 'mc-blink');

  return (
    <span className={cx('mc-cat', className)} style={{ width: size, height: size, ...style }} aria-hidden="true">
      <span className="mc-cat__ear mc-cat__ear--l" style={{ background: palette.dark, filter: furFilter }} />
      <span className="mc-cat__ear mc-cat__ear--r" style={{ background: palette.dark, filter: furFilter }} />
      <span className="mc-cat__inner mc-cat__inner--l" style={{ background: inner }} />
      <span className="mc-cat__inner mc-cat__inner--r" style={{ background: inner }} />
      <span
        className="mc-cat__head"
        style={{
          background: `radial-gradient(circle at 40% 30%, ${palette.light} 0%, ${palette.fur} 58%, ${palette.dark} 100%)`,
          boxShadow: palette.ring ? `inset 0 0 0 2px ${palette.ring}` : undefined,
          filter: furFilter,
        }}
      />
      <span className={cx(eyeClass, 'mc-cat__eye--l')} style={{ background: palette.eye }} />
      <span className={cx(eyeClass, 'mc-cat__eye--r')} style={{ background: palette.eye }} />
      <span className="mc-cat__nose" />
      {whiskers && !mini && (
        <>
          <span className="mc-cat__whisker mc-cat__whisker--l1" style={{ background: whiskerColor }} />
          <span className="mc-cat__whisker mc-cat__whisker--l2" style={{ background: whiskerColor }} />
          <span className="mc-cat__whisker mc-cat__whisker--r1" style={{ background: whiskerColor }} />
          <span className="mc-cat__whisker mc-cat__whisker--r2" style={{ background: whiskerColor }} />
        </>
      )}
      {blush && (
        <>
          <span className="mc-cat__blush mc-cat__blush--l" />
          <span className="mc-cat__blush mc-cat__blush--r" />
        </>
      )}
      {glasses && (
        <>
          <span className="mc-cat__glass mc-cat__glass--l" />
          <span className="mc-cat__glass mc-cat__glass--r" />
          <span className="mc-cat__bridge" />
        </>
      )}
      {collar && (
        <>
          <span className="mc-cat__collar" style={{ background: collar }} />
          <span className="mc-cat__bell" />
        </>
      )}
    </span>
  );
}
