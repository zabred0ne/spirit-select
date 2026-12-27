import { useEffect } from 'react';

let activeLocks = 0;
let savedHtmlOverflow = '';
let savedBodyOverflow = '';
let savedBodyTouchAction = '';

const preventScroll = (e: Event) => {
  e.preventDefault();
};

function acquireScrollLock() {
  if (activeLocks === 0) {
    const html = document.documentElement;
    const body = document.body;
    savedHtmlOverflow = html.style.overflow;
    savedBodyOverflow = body.style.overflow;
    savedBodyTouchAction = body.style.touchAction;

    html.classList.add('lenis-stopped');
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';

    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('wheel', preventScroll, { passive: false });
  }
  activeLocks += 1;
}

function releaseScrollLock() {
  activeLocks = Math.max(0, activeLocks - 1);
  if (activeLocks === 0) {
    const html = document.documentElement;
    const body = document.body;
    html.classList.remove('lenis-stopped');
    html.style.overflow = savedHtmlOverflow;
    body.style.overflow = savedBodyOverflow;
    body.style.touchAction = savedBodyTouchAction;

    window.removeEventListener('touchmove', preventScroll);
    window.removeEventListener('wheel', preventScroll);
  }
}

/**
 * Reference-counted hard scroll lock (Lenis + wheel + iOS touchmove).
 * Safely handles overlapping locks (e.g. closing mobile drawer while opening LoginModal)
 * without ever leaving html/body stuck at overflow: hidden.
 */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    acquireScrollLock();
    return () => {
      releaseScrollLock();
    };
  }, [locked]);
}
