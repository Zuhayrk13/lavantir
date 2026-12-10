import { useCallback, useEffect, useRef, useState } from 'react';

import { REVEAL_DURATION_MS, revealRadiusAt } from './reveal';

const FRAME_MS = 32;

/** Drives the growing colour circle for a freshly unlocked spot. */
export function useReveal() {
  const [revealing, setRevealing] = useState<{ spotId: string; radiusM: number } | null>(null);
  const frame = useRef<number | null>(null);

  const stop = () => {
    if (frame.current != null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };

  const start = useCallback((spotId: string, fullRadiusM: number) => {
    stop();
    const startedAt = Date.now();
    let lastUpdate = 0;
    setRevealing({ spotId, radiusM: 0 });
    const tick = () => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= REVEAL_DURATION_MS) {
        setRevealing(null);
        frame.current = null;
        return;
      }
      if (elapsed - lastUpdate >= FRAME_MS) {
        lastUpdate = elapsed;
        setRevealing({ spotId, radiusM: revealRadiusAt(elapsed, fullRadiusM) });
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => stop, []);
  return { revealing, start };
}
