import { useCallback, useEffect, useState } from 'react';

// A wait before a code can be sent again. Auth refuses a second code to the
// same address within a minute; counting it down on the button says so
// before the reader runs into the refusal.
export function useCooldown(seconds: number, startNow = false) {
  const [until, setUntil] = useState(() => (startNow ? Date.now() + seconds * 1000 : 0));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  const start = useCallback(() => {
    const time = Date.now();
    setNow(time);
    setUntil(time + seconds * 1000);
  }, [seconds]);

  return { left: Math.max(0, Math.ceil((until - now) / 1000)), start };
}
