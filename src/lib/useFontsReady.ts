import { useEffect, useState } from 'react';

let allFontsReady = false;
let brandFontReady = false;

/**
 * Resolves as soon as our local preloaded WOFF2 brand font ("TSpirit Work 26") is ready
 * (with a 400ms safety timeout) — avoids stalling Hero LCP on external body-font CSS.
 */
export function useBrandFontReady(): boolean {
  const [ready, setReady] = useState(() => brandFontReady);

  useEffect(() => {
    if (brandFontReady) {
      setReady(true);
      return;
    }

    let cancelled = false;
    const finish = () => {
      brandFontReady = true;
      if (!cancelled) setReady(true);
    };

    if (typeof document !== 'undefined' && document.fonts?.load) {
      const safetyTimer = window.setTimeout(finish, 400);
      document.fonts
        .load('400 1em "TSpirit Work 26"')
        .then(finish, finish)
        .finally(() => window.clearTimeout(safetyTimer));
      return () => {
        cancelled = true;
        window.clearTimeout(safetyTimer);
      };
    }

    finish();
    return () => {
      cancelled = true;
    };
  }, []);

  return ready;
}

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => allFontsReady);

  useEffect(() => {
    if (allFontsReady) {
      setReady(true);
      return;
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        allFontsReady = true;
        if (!cancelled) setReady(true);
      });
    } else {
      allFontsReady = true;
      setReady(true);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return ready;
}
