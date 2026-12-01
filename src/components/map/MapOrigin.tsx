import { MAP } from '../../lib/geometry';
import { Cat } from '../Cat';
import { LaptopCat } from '../icons';

export function MapOrigin() {
  return (
    <>
      <div className="mc-laptop" style={{ left: MAP.laptopLeft, top: MAP.centerY - MAP.laptopHeight / 2 }} aria-hidden="true">
        <LaptopCat />
      </div>
      <span className="mc-display mc-map-label" style={{ left: 0, top: MAP.centerY + 32, width: 88 }}>
        You
      </span>
      <div className="mc-rulecat" style={{ left: MAP.ruleCatLeft, top: MAP.centerY - 46 }} aria-hidden="true">
        <Cat fur="lilac" size={MAP.ruleCatSize} whiskers blush glasses blink className="mc-breathe" />
        <span className="mc-rulecat__yarn" />
      </div>
      <span className="mc-display mc-map-label" style={{ left: MAP.ruleCatLeft - 20, top: MAP.centerY + 42, width: 120 }}>
        Rules
      </span>
    </>
  );
}
