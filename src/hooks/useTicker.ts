import { useEffect, useRef } from 'react';

/**
 * Calls `onTick` every `intervalMs`. Does nothing when the user prefers
 * reduced motion, so the demo traffic stays still for them.
 */
export function useTicker(onTick: () => void, intervalMs: number) {
  const callback = useRef(onTick);

  useEffect(() => {
    callback.current = onTick;
  });

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduceMotion) return;
    const id = window.setInterval(() => callback.current(), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
}
