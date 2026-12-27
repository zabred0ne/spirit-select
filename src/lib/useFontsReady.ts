import { useEffect, useState } from 'react';

let fontsAlreadyReady = false;

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => fontsAlreadyReady);

  useEffect(() => {
    if (fontsAlreadyReady) {
      setReady(true);
      return;
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        fontsAlreadyReady = true;
        if (!cancelled) setReady(true);
      });
    } else {
      fontsAlreadyReady = true;
      setReady(true);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return ready;
}
