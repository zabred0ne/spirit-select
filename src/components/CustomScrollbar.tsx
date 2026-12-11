import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type Lenis from 'lenis';

interface CustomScrollbarProps {
  lenisRef: MutableRefObject<Lenis | null>;
}

const MIN_THUMB_H = 52;
const MAX_THUMB_H = 136;

export function CustomScrollbar({ lenisRef }: CustomScrollbarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const dragGrabOffsetRef = useRef(0);
  const thumbHRef = useRef(72);
  // Cached geometry avoids forced layout reflows (scrollHeight / clientHeight) on every scroll tick
  const metricsRef = useRef({ maxScroll: 1, maxTravel: 0 });

  const [isScrolling, setIsScrolling] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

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
    const wake = () => {
      setIsScrolling(true);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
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
  }, []);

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

  const active = isScrolling || isHovered || isDragging;
  const expanded = isHovered || isDragging;

  return (
    <div
      aria-hidden="true"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className={`custom-scrollbar-shell fixed right-1.5 top-[72px] bottom-[22px] z-50 hidden w-6 select-none transition-opacity duration-300 md:block ${
        active ? 'opacity-100' : 'opacity-40'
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
        {/* Hairline Spirit glass rail */}
        <div
          className={`pointer-events-none absolute right-[6px] inset-y-0 rounded-full transition-all duration-200 ${
            expanded ? 'w-[3px] opacity-100' : 'w-[2px] opacity-65'
          }`}
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(141, 170, 255, 0) 0%, rgba(141, 170, 255, 0.24) 7%, rgba(141, 170, 255, 0.2) 93%, rgba(141, 170, 255, 0) 100%)',
          }}
        />

        {/* Iridescent Spirit ice-cobalt thumb */}
        <div
          ref={thumbRef}
          className={`pointer-events-none absolute top-0 rounded-full will-change-transform transition-[width,right,box-shadow,filter] duration-200 ${
            expanded
              ? 'right-[5px] w-[5px] brightness-110'
              : 'right-[5.5px] w-[3px]'
          }`}
          style={{
            height: `${MIN_THUMB_H}px`,
            backgroundImage:
              'linear-gradient(180deg, #FFFFFF 0%, #BEE4F4 22%, #648AFF 68%, #467BFF 100%)',
            boxShadow: expanded
              ? '0 0 14px rgba(100, 138, 255, 0.72), 0 0 5px rgba(218, 255, 255, 0.65)'
              : '0 0 10px rgba(100, 138, 255, 0.48), 0 0 3px rgba(190, 228, 244, 0.35)',
          }}
        />
      </div>
    </div>
  );
}
