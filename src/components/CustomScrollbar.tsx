import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type Lenis from 'lenis';

interface CustomScrollbarProps {
  lenisRef: MutableRefObject<Lenis | null>;
}

const MIN_THUMB_H = 52;
const MAX_THUMB_H = 136;

const DESKTOP_FINE_MQ = '(pointer: fine) and (min-width: 768px)';

export function CustomScrollbar({ lenisRef }: CustomScrollbarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const isScrollingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragGrabOffsetRef = useRef(0);
  const thumbHRef = useRef(72);
  // Cached geometry avoids forced layout reflows (scrollHeight / clientHeight) on every scroll tick
  const metricsRef = useRef({ maxScroll: 1, maxTravel: 0 });

  const [enabled, setEnabled] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia(DESKTOP_FINE_MQ).matches
      : false
  );
  const [isScrollable, setIsScrollable] = useState(true);
  const [isScrolling, setIsScrolling] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Only mount and attach listeners on pointer-fine desktop screens (zero overhead on mobile & iPad)
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_FINE_MQ);
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const updateThumbPosition = () => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    const { maxScroll, maxTravel } = metricsRef.current;
    const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    const y = ratio * maxTravel;
    thumb.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  };

  const measureAndSync = () => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;

    const docH = document.documentElement.scrollHeight;
    const viewH = window.innerHeight;
    const scrollable = docH - viewH > 2;
    setIsScrollable((prev) => (prev === scrollable ? prev : scrollable));
    const maxScroll = Math.max(1, docH - viewH);
    const trackH = track.clientHeight;
    if (trackH <= 0) return;

    const thumbH = Math.max(
      MIN_THUMB_H,
      Math.min(MAX_THUMB_H, Math.round((viewH / docH) * trackH))
    );
    thumbHRef.current = thumbH;
    metricsRef.current = {
      maxScroll,
      maxTravel: Math.max(0, trackH - thumbH),
    };

    thumb.style.height = `${thumbH}px`;
    updateThumbPosition();
  };

  useEffect(() => {
    if (!enabled) return;

    const wake = () => {
      if (!isScrollingRef.current) {
        isScrollingRef.current = true;
        setIsScrolling(true);
      }
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        isScrollingRef.current = false;
        setIsScrolling(false);
      }, 1150);
    };

    const onScroll = () => {
      updateThumbPosition();
      wake();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measureAndSync, { passive: true });

    const ro = new ResizeObserver(measureAndSync);
    ro.observe(document.documentElement);
    if (document.body) ro.observe(document.body);

    // Measure after initial mount & ScrollTrigger pin spacers settle
    measureAndSync();
    const t1 = window.setTimeout(measureAndSync, 120);
    const t2 = window.setTimeout(measureAndSync, 500);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measureAndSync);
      ro.disconnect();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [enabled]);

  const scrollToClientY = (clientY: number, grabOffset: number, immediate: boolean) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.height - thumbHRef.current);
    const thumbTop = clientY - rect.top - grabOffset;
    const ratio = Math.max(0, Math.min(1, thumbTop / maxTravel));
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const targetY = ratio * maxScroll;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, immediate
        ? { immediate: true, force: true }
        : { duration: 0.72 }
      );
    } else {
      window.scrollTo({
        top: targetY,
        behavior: immediate ? 'auto' : 'smooth',
      });
    }
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;

    e.preventDefault();
    const thumbRect = thumb.getBoundingClientRect();
    const hitThumb =
      e.clientY >= thumbRect.top - 8 && e.clientY <= thumbRect.bottom + 8;

    const grabOffset = hitThumb
      ? e.clientY - thumbRect.top
      : thumbHRef.current / 2;

    dragGrabOffsetRef.current = grabOffset;
    isDraggingRef.current = true;
    setIsDragging(true);
    track.setPointerCapture(e.pointerId);

    if (!hitThumb) {
      scrollToClientY(e.clientY, grabOffset, false);
    }
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    scrollToClientY(e.clientY, dragGrabOffsetRef.current, true);
  };

  const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    trackRef.current?.releasePointerCapture(e.pointerId);
  };

  if (!enabled) return null;

  const active = isScrolling || isHovered || isDragging;
  const expanded = isHovered || isDragging;

  return (
    <div
      aria-hidden="true"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className={`custom-scrollbar-shell fixed right-1.5 top-[72px] bottom-[22px] z-50 w-6 select-none transition-opacity duration-300 ${
        !isScrollable
          ? 'pointer-events-none opacity-0'
          : active
            ? 'opacity-100'
            : 'opacity-40'
      }`}
    >
      <div
        ref={trackRef}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerUp}
        onPointerCancel={handleTrackPointerUp}
        className={`relative h-full w-full ${
          isDragging ? 'cursor-grabbing' : 'cursor-pointer'
        }`}
      >
        {/* Whisper-thin Spirit glass hairline rail */}
        <div
          className={`pointer-events-none absolute right-[6px] inset-y-0 rounded-full transition-all duration-200 ${
            expanded ? 'w-[2px] opacity-90' : 'w-px opacity-55'
          }`}
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(141, 170, 255, 0) 0%, rgba(141, 170, 255, 0.24) 7%, rgba(141, 170, 255, 0.2) 93%, rgba(141, 170, 255, 0) 100%)',
          }}
        />

        {/* Slim iridescent Spirit ice-cobalt thumb (clean flat finish, no glow) */}
        <div
          ref={thumbRef}
          className={`pointer-events-none absolute right-[5.5px] top-0 rounded-full will-change-transform transition-[width,filter] duration-200 ${
            expanded
              ? 'w-[3px] brightness-110'
              : 'w-[2px]'
          }`}
          style={{
            height: `${MIN_THUMB_H}px`,
            backgroundImage:
              'linear-gradient(180deg, #FFFFFF 0%, #BEE4F4 22%, #648AFF 68%, #467BFF 100%)',
          }}
        />
      </div>
    </div>
  );
}
