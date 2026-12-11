import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { FEATURES } from '../data/features';
import featuresBgShardSvg from '../assets/features-bg-shard.svg';
import heroSpiritTextSvg from '../assets/hero-spirit-text.svg';
import heroSelectTextSvg from '../assets/hero-select-text.svg';
import heroLogoIconSvg from '../assets/hero-logo-icon.svg';
import cardAccentSilhouetteSvg from '../assets/card-accent-silhouette.svg';
import cardSpiritTextSvg from '../assets/card-spirit-text.svg';
import cardSelectTextSvg from '../assets/card-select-text.svg';
import cardLogoIconSvg from '../assets/card-logo-icon.svg';
import revealCardLightSvg from '../assets/reveal-card-a.svg';
import revealCardDarkSvg from '../assets/reveal-card-b.svg';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const TOTAL = FEATURES.length;
const ITEM_DURATION_SEC = 3.4;

// Alternating symmetric horizontal deck (stride 220px = 200px card + 20px gap):
// 6 cards left + Hero Dark Card (center) + 6 cards right -> 2860px wide, fills even ultrawide screens edge-to-edge.
// True 3-plane optical depth parallax:
// - Distant cards: slower climb, smaller startScale (0.76..0.84), lower z-index
// - Midground cards: medium climb, near-1.0 startScale
// - Foreground cards: faster climb, larger startScale (1.16..1.30), foreground bokeh blur (5..9.5px), higher z-index
// All 13 cards converge into identical scale = 1, blur = 0, y = 0 at ALIGN_END_P (0.54).
const HERO_INDEX = 6;
const ALIGN_END_P = 0.54;

interface DeckSlot {
  id: string;
  index: number;
  lineOffsetIndex: number; // -6 .. +6 (0 = dead center Hero Dark Card)
  startP: number; // scroll progress when this card begins climbing (0.00 .. 0.22)
  depthOffset: number; // extra px below bottom viewport edge before climbing
  startScale: number; // optical depth scale (< 1 distant, > 1 close foreground)
  startBlur: number; // foreground lens bokeh blur in px (closer cards = stronger blur, rack-focuses to 0)
  depthZ: number; // stacking order during climb (foreground cards sit above distant ones)
  isHero: boolean;
  src: string;
}

const DECK_SLOTS: DeckSlot[] = [
  { id: 'c-0', index: 0, lineOffsetIndex: -6, startP: 0.14, depthOffset: 260, startScale: 1.16, startBlur: 5, depthZ: 30, isHero: false, src: revealCardDarkSvg },
  { id: 'c-1', index: 1, lineOffsetIndex: -5, startP: 0.04, depthOffset: 75, startScale: 0.82, startBlur: 0, depthZ: 10, isHero: false, src: revealCardLightSvg },
  { id: 'c-2', index: 2, lineOffsetIndex: -4, startP: 0.0, depthOffset: 15, startScale: 0.76, startBlur: 0, depthZ: 10, isHero: false, src: revealCardDarkSvg },
  { id: 'c-3', index: 3, lineOffsetIndex: -3, startP: 0.16, depthOffset: 300, startScale: 1.2, startBlur: 6.5, depthZ: 30, isHero: false, src: revealCardLightSvg },
  { id: 'c-4', index: 4, lineOffsetIndex: -2, startP: 0.22, depthOffset: 460, startScale: 1.3, startBlur: 9.5, depthZ: 35, isHero: false, src: revealCardDarkSvg },
  { id: 'c-5', index: 5, lineOffsetIndex: -1, startP: 0.1, depthOffset: 170, startScale: 1.07, startBlur: 2.5, depthZ: 25, isHero: false, src: revealCardLightSvg },
  { id: 'c-6', index: 6, lineOffsetIndex: 0, startP: 0.05, depthOffset: 90, startScale: 0.94, startBlur: 0, depthZ: 20, isHero: true, src: revealCardDarkSvg },
  { id: 'c-7', index: 7, lineOffsetIndex: 1, startP: 0.13, depthOffset: 240, startScale: 1.12, startBlur: 4, depthZ: 25, isHero: false, src: revealCardLightSvg },
  { id: 'c-8', index: 8, lineOffsetIndex: 2, startP: 0.02, depthOffset: 40, startScale: 0.8, startBlur: 0, depthZ: 10, isHero: false, src: revealCardDarkSvg },
  { id: 'c-9', index: 9, lineOffsetIndex: 3, startP: 0.19, depthOffset: 380, startScale: 1.25, startBlur: 8, depthZ: 30, isHero: false, src: revealCardLightSvg },
  { id: 'c-10', index: 10, lineOffsetIndex: 4, startP: 0.07, depthOffset: 110, startScale: 0.92, startBlur: 0, depthZ: 15, isHero: false, src: revealCardDarkSvg },
  { id: 'c-11', index: 11, lineOffsetIndex: 5, startP: 0.17, depthOffset: 340, startScale: 1.22, startBlur: 7, depthZ: 30, isHero: false, src: revealCardLightSvg },
  { id: 'c-12', index: 12, lineOffsetIndex: 6, startP: 0.06, depthOffset: 95, startScale: 0.84, startBlur: 0, depthZ: 10, isHero: false, src: revealCardDarkSvg },
];

const getCardScale = () => {
  const availH = window.innerHeight - 116;
  const availW = window.innerWidth - 32;
  return Math.max(0.45, Number(Math.min(1, availH / 800, availW / 600).toFixed(4)));
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeInOutExpo = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5
    ? Math.pow(2, 20 * t - 10) / 2
    : (2 - Math.pow(2, -20 * t + 10)) / 2;
};

interface FeaturesSectionProps {
  onCtaClick?: () => void;
}

export function FeaturesSection({ onCtaClick }: FeaturesSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const heroGroupRef = useRef<HTMLDivElement>(null);
  const heroMountItemsRef = useRef<(HTMLDivElement | null)[]>([]);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const scrollHintInnerRef = useRef<HTMLDivElement>(null);

  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardTiltRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const accentRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const contentRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dividerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressRefs = useRef<(HTMLDivElement | null)[]>([]);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const tiltXToRef = useRef<gsap.QuickToFunc | null>(null);
  const tiltYToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentXToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenXToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenAlphaToRef = useRef<gsap.QuickToFunc | null>(null);
  const isHoveredRef = useRef(false);
  const isPointerOverCardRef = useRef(false);
  const isInViewRef = useRef(true);
  const isExpandedRef = useRef(false);
  const idleTimeRef = useRef(0);
  const idleBlendRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [timelineReady, setTimelineReady] = useState(false);
  const [heroInteractive, setHeroInteractive] = useState(true);
  const [cardScale, setCardScale] = useState(1);

  useEffect(() => {
    const computeScale = () => {
      setCardScale(getCardScale());
    };
    computeScale();
    window.addEventListener('resize', computeScale, { passive: true });
    return () => window.removeEventListener('resize', computeScale);
  }, []);

  useGSAP(
    () => {
      const section = sectionRef.current;
      const card = cardRef.current;
      const tiltHost = cardTiltRef.current;
      const heroGroup = heroGroupRef.current;
      const logo = logoRef.current;
      const footer = footerRef.current;
      const rows = contentRowRefs.current.filter(Boolean) as HTMLDivElement[];
      const dividers = dividerRefs.current.filter(Boolean) as HTMLDivElement[];
      const heroMountItems = heroMountItemsRef.current.filter(
        Boolean
      ) as HTMLDivElement[];

      if (!section || !card || !tiltHost || !rows.length) return;

      const mm = gsap.matchMedia();

      // Reduced-motion path: clean static expanded card
      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (heroGroup) gsap.set(heroGroup, { opacity: 0, pointerEvents: 'none' });
        if (scrollHintInnerRef.current) {
          gsap.set(scrollHintInnerRef.current, { opacity: 0 });
        }
        slotRefs.current.forEach((slotEl, i) => {
          if (!slotEl) return;
          gsap.set(slotEl, {
            x: 0,
            y: 0,
            scale: 1,
            opacity: i === HERO_INDEX ? 1 : 0,
            filter: 'none',
          });
        });
        gsap.set(card, { scale: 1, borderRadius: '20px' });
        if (logo) gsap.set(logo, { opacity: 1, y: 0 });
        if (footer) gsap.set(footer, { opacity: 1, y: 0 });
        gsap.set(rows, { x: 0, opacity: 1 });
        gsap.set(dividers, { scaleX: 1 });
        setHeroInteractive(false);
        isExpandedRef.current = true;
        setTimelineReady(true);
      });

      // Full-motion vertical-rise flow (matches Figma Flow 24:36 -> 24:230 -> 24:99 -> 24:162 -> 24:195 -> 14:124):
      // 0.00 -> 0.36: Start Hero rises upward with blur & fade as the staggered card wall pushes in from below
      // 0.00 -> 0.54: Vertically scattered card row rises smoothly from below & aligns into a crisp horizontal line
      // 0.56 -> 0.78: Side wings part outward while center Dark Card expands 200x267 -> 600x800
      // 0.73 -> 0.93: Logo, 6 features, 1px hairlines, and Membership Card footer bloom inside
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        let mountTl: gsap.core.Timeline | null = null;
        if (window.scrollY < window.innerHeight * 0.3 && heroMountItems.length) {
          mountTl = gsap.timeline();
          mountTl.fromTo(
            heroMountItems,
            { y: 30, opacity: 0, filter: 'blur(8px)' },
            {
              y: 0,
              opacity: 1,
              filter: 'blur(0px)',
              duration: 0.85,
              stagger: 0.09,
              ease: 'power3.out',
              clearProps: 'transform,filter',
            },
            0.08
          );
          if (scrollHintInnerRef.current) {
            mountTl.fromTo(
              scrollHintInnerRef.current,
              { opacity: 0, y: 10 },
              { opacity: 0.72, y: 0, duration: 0.6, ease: 'power2.out' },
              0.68
            );
          }
        } else {
          gsap.set(heroMountItems, { opacity: 1 });
          if (scrollHintInnerRef.current) {
            gsap.set(scrollHintInnerRef.current, { opacity: 0 });
          }
        }

        // Dedicated 3D push-away perspective tilt on cardTiltRef (canonical rotationX / rotationY)
        gsap.set(tiltHost, {
          rotationX: 0,
          rotationY: 0,
          transformPerspective: 800,
          transformOrigin: 'center center',
        });

        tiltXToRef.current = gsap.quickTo(tiltHost, 'rotationX', {
          duration: 0.34,
          ease: 'power3.out',
        });
        tiltYToRef.current = gsap.quickTo(tiltHost, 'rotationY', {
          duration: 0.34,
          ease: 'power3.out',
        });
        if (accentRef.current) {
          accentXToRef.current = gsap.quickTo(accentRef.current, 'x', {
            duration: 0.4,
            ease: 'power3.out',
          });
          accentYToRef.current = gsap.quickTo(accentRef.current, 'y', {
            duration: 0.4,
            ease: 'power3.out',
          });
        }

        // Smoothly interpolated specular sheen coordinates & opacity (seamless handoff between cursor & passive float)
        const sheenState = { x: 50, y: 50, opacity: 0 };
        const renderSheen = () => {
          if (!sheenRef.current) return;
          sheenRef.current.style.opacity = sheenState.opacity.toFixed(3);
          sheenRef.current.style.background = `radial-gradient(530px circle at ${sheenState.x.toFixed(1)}% ${sheenState.y.toFixed(1)}%, rgba(175, 214, 255, 0.2), rgba(141, 170, 255, 0.05) 38%, transparent 68%)`;
        };
        renderSheen();

        sheenXToRef.current = gsap.quickTo(sheenState, 'x', {
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: renderSheen,
        });
        sheenYToRef.current = gsap.quickTo(sheenState, 'y', {
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: renderSheen,
        });
        sheenAlphaToRef.current = gsap.quickTo(sheenState, 'opacity', {
          duration: 0.42,
          ease: 'power2.out',
          onUpdate: renderSheen,
        });

        let lastHeroInteractive = true;

        const applyProgress = (rawP: number) => {
          const p = clamp01(rawP);

          // Scroll hint fades out right away
          if (scrollHintRef.current) {
            const hintOpacity = 1 - clamp01(p / 0.05);
            gsap.set(scrollHintRef.current, {
              opacity: hintOpacity,
              y: -12 * (1 - hintOpacity),
            });
          }

          // Hero stays stationary in place (y = 0) while the cards first climb into view (0.00 -> 0.14),
          // then dissolves smoothly into depth-of-field blur & zero opacity (0.14 -> 0.36)
          const heroFadeT = easeInOutCubic(clamp01((p - 0.14) / 0.22));
          if (heroGroup) {
            gsap.set(heroGroup, {
              y: 0,
              opacity: 1 - heroFadeT,
              filter:
                heroFadeT > 0.01
                  ? `blur(${(heroFadeT * 18).toFixed(2)}px)`
                  : 'none',
            });
          }

          const canClickHero = p < 0.16;
          if (canClickHero !== lastHeroInteractive) {
            lastHeroInteractive = canClickHero;
            setHeroInteractive(canClickHero);
          }

          // Act 1: Multi-depth parallax cascade from TOP to BOTTOM — distant cards are smaller & slower,
          // foreground cards are larger, faster & bokeh-blurred.
          // All 13 cards rack-focus and converge into identical scale = 1, blur = 0, y = 0 at ALIGN_END_P (0.54).
          const halfDeckViewportH = window.innerHeight / 2 / getCardScale();
          const baseTopY = halfDeckViewportH + 340;

          // Act 2: Side wings part cleanly outward & Hero Dark Card expands 200x267 -> 600x800 (0.56 -> 0.78)
          const expandT = easeInOutExpo(clamp01((p - 0.56) / 0.22));

          DECK_SLOTS.forEach((slot) => {
            const el = slotRefs.current[slot.index];
            if (!el) return;

            const localT = clamp01(
              (p - slot.startP) / (ALIGN_END_P - slot.startP)
            );
            const easedT = easeOutCubic(localT);
            const depthRemain = 1 - easedT;

            const scale = lerp(slot.startScale, 1, easedT);
            const blurPx =
              slot.startBlur > 0
                ? slot.startBlur * Math.pow(depthRemain, 1.35)
                : 0;

            const baseX = slot.lineOffsetIndex * 220;
            // Subtle optical perspective spread for near/far cards that settles cleanly to baseX
            let x = baseX * (1 + (scale - 1) * 0.14);
            const y = lerp(-(baseTopY + slot.depthOffset), 0, easedT);
            let opacity = 1;

            if (!slot.isHero) {
              const dist = Math.abs(slot.lineOffsetIndex);
              const partStart = 0.55 + (dist - 1) * 0.01;
              const partT = easeInOutCubic(clamp01((p - partStart) / 0.21));
              const dir = Math.sign(slot.lineOffsetIndex);
              x += dir * (540 + dist * 60) * partT;
              opacity = 1 - clamp01((partT - 0.45) / 0.55);
            }

            gsap.set(el, {
              x,
              y,
              scale,
              opacity,
              zIndex: slot.isHero && p >= ALIGN_END_P ? 40 : slot.depthZ,
              filter: blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : 'none',
            });
          });

          // Hero Dark Membership Card expansion (200x267 -> 600x800, borderRadius 42px -> 20px)
          gsap.set(card, {
            scale: lerp(1 / 3, 1, expandT),
            borderRadius: `${lerp(42, 20, expandT).toFixed(2)}px`,
          });

          // Act 3: Interior content bloom inside expanded card (0.73 -> 0.93)
          const logoT = easeOutCubic(clamp01((p - 0.73) / 0.11));
          if (logo) {
            gsap.set(logo, { opacity: logoT, y: lerp(14, 0, logoT) });
          }

          const footerT = easeOutCubic(clamp01((p - 0.75) / 0.11));
          if (footer) {
            gsap.set(footer, { opacity: footerT, y: lerp(14, 0, footerT) });
          }

          rows.forEach((rowEl, idx) => {
            const rowStart = 0.74 + idx * 0.014;
            const rt = easeOutCubic(clamp01((p - rowStart) / 0.1));
            gsap.set(rowEl, { opacity: rt, x: lerp(-18, 0, rt) });
          });

          dividers.forEach((divEl, idx) => {
            const divStart = 0.75 + idx * 0.014;
            const dt = easeOutCubic(clamp01((p - divStart) / 0.1));
            gsap.set(divEl, { scaleX: dt });
          });

          // Activate interactive timeline + 3D perspective hover / passive float once card is expanded
          const expanded = p >= 0.84;
          if (expanded !== isExpandedRef.current) {
            isExpandedRef.current = expanded;
            setTimelineReady(expanded);
            idleBlendRef.current = 0;
            if (!expanded) {
              isPointerOverCardRef.current = false;
              tiltXToRef.current?.(0);
              tiltYToRef.current?.(0);
              accentXToRef.current?.(0);
              accentYToRef.current?.(0);
              sheenAlphaToRef.current?.(0);
            }
          }
        };

        // Organic passive corner-to-corner 3D float when expanded & not hovered by pointer
        const onIdleTick = (_time: number, deltaTime: number) => {
          if (
            !isExpandedRef.current ||
            isPointerOverCardRef.current ||
            !isInViewRef.current
          ) {
            return;
          }

          const dt = Math.min(0.05, deltaTime / 1000);
          idleTimeRef.current += dt;
          idleBlendRef.current = Math.min(1, idleBlendRef.current + dt * 1.1);

          const t = idleTimeRef.current;
          const w = easeOutCubic(idleBlendRef.current);

          // Incommensurate diagonal sine/cosine keeps motion leaning smoothly corner-to-corner
          const swayY = Math.sin(t * 0.78);
          const swayX = Math.cos(t * 0.56);

          tiltXToRef.current?.(swayX * 5.8 * w);
          tiltYToRef.current?.(swayY * 7.2 * w);
          accentXToRef.current?.(-swayY * 15 * w);
          accentYToRef.current?.(swayX * 13 * w);

          sheenXToRef.current?.(50 + swayY * 30);
          sheenYToRef.current?.(50 - swayX * 28);
          sheenAlphaToRef.current?.(0.62 * w);
        };
        gsap.ticker.add(onIdleTick);

        const scrubState = { progress: 0 };
        const scrubProgressTo = gsap.quickTo(scrubState, 'progress', {
          duration: 0.14,
          ease: 'power2.out',
          onUpdate: () => applyProgress(scrubState.progress),
        });

        const pinTrigger = ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 2.45)}`,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            scrubProgressTo(self.progress);
          },
          onRefresh: (self) => {
            scrubState.progress = self.progress;
            applyProgress(self.progress);
          },
        });

        scrubState.progress = pinTrigger.progress;
        applyProgress(pinTrigger.progress);

        const rafId = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          cancelAnimationFrame(rafId);
          gsap.ticker.remove(onIdleTick);
          mountTl?.kill();
          pinTrigger.kill();
          tiltXToRef.current = null;
          tiltYToRef.current = null;
          accentXToRef.current = null;
          accentYToRef.current = null;
          sheenXToRef.current = null;
          sheenYToRef.current = null;
          sheenAlphaToRef.current = null;
        };
      });

      return () => {
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  // Pause auto-advance timeline whenever Features leaves viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        isInViewRef.current = visible;
        const tw = progressTweenRef.current;
        if (!tw) return;
        if (visible && !isHoveredRef.current) {
          tw.resume();
        } else {
          tw.pause();
        }
      },
      { threshold: 0.25 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Linear progress bar on active item's divider -> auto-advances when expanded
  useEffect(() => {
    progressTweenRef.current?.kill();
    progressTweenRef.current = null;

    if (!timelineReady) {
      progressRefs.current.forEach((bar) => {
        if (!bar) return;
        gsap.killTweensOf(bar);
        gsap.to(bar, {
          opacity: 0,
          duration: 0.18,
          onComplete: () => {
            gsap.set(bar, { scaleX: 0 });
          },
        });
      });
      return;
    }

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    progressRefs.current.forEach((bar, idx) => {
      if (!bar || idx === activeIndex) return;
      gsap.killTweensOf(bar);
      gsap.to(bar, {
        opacity: 0,
        duration: 0.2,
        ease: 'power2.out',
        onComplete: () => {
          gsap.set(bar, { scaleX: 0 });
        },
      });
    });

    const activeBar = progressRefs.current[activeIndex];
    if (!activeBar) return;

    gsap.killTweensOf(activeBar);

    if (prefersReduced) {
      gsap.set(activeBar, { scaleX: 1, opacity: 1 });
      return;
    }

    gsap.set(activeBar, { scaleX: 0, opacity: 1 });

    const tween = gsap.to(activeBar, {
      scaleX: 1,
      duration: ITEM_DURATION_SEC,
      ease: 'none',
      onComplete: () => {
        setActiveIndex((prev) => (prev + 1) % TOTAL);
      },
    });

    if (isHoveredRef.current || !isInViewRef.current) {
      tween.pause();
    }

    progressTweenRef.current = tween;

    return () => {
      tween.kill();
    };
  }, [activeIndex, timelineReady]);

  const handleSelect = useCallback((idx: number) => {
    if (!isExpandedRef.current) return;
    setActiveIndex(idx);
  }, []);

  const handleCardPointerEnter = () => {
    if (!isExpandedRef.current) return;
    isPointerOverCardRef.current = true;
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isExpandedRef.current) return;
    isPointerOverCardRef.current = true;
    const host = slotRefs.current[HERO_INDEX] ?? cardRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const dx = nx - 0.5;
    const dy = ny - 0.5;

    // Push-away 3D perspective tilt (±11°): hovered edge recedes INTO the screen
    tiltXToRef.current?.(-dy * 22);
    tiltYToRef.current?.(dx * 22);
    accentXToRef.current?.(-dx * 28);
    accentYToRef.current?.(-dy * 24);

    sheenXToRef.current?.(nx * 100);
    sheenYToRef.current?.(ny * 100);
    sheenAlphaToRef.current?.(1);
  };

  const handleCardPointerLeave = () => {
    isPointerOverCardRef.current = false;
    if (!isExpandedRef.current) {
      idleBlendRef.current = 0;
      tiltXToRef.current?.(0);
      tiltYToRef.current?.(0);
      accentXToRef.current?.(0);
      accentYToRef.current?.(0);
      sheenAlphaToRef.current?.(0);
    }
    isHoveredRef.current = false;
    if (isInViewRef.current) {
      progressTweenRef.current?.resume();
    }
  };

  const handleListMouseEnter = () => {
    if (!isExpandedRef.current) return;
    isHoveredRef.current = true;
    progressTweenRef.current?.pause();
  };

  const handleListMouseLeave = () => {
    isHoveredRef.current = false;
    if (isInViewRef.current) {
      progressTweenRef.current?.resume();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (idx + 1) % TOTAL;
      handleSelect(next);
      buttonRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (idx - 1 + TOTAL) % TOTAL;
      handleSelect(prev);
      buttonRefs.current[prev]?.focus();
    }
  };

  return (
    <section
      ref={sectionRef}
      id="features"
      aria-label="Spirit Select — Главная и преимущества"
      className="features-canvas relative flex h-svh min-h-[640px] w-full items-center justify-center overflow-hidden"
    >
      {/* Layer 0: Clean Figma geometric diagonal shard vector (24:38), constant beneath the subtle noise tile */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
      >
        <div className="relative aspect-[16/9] min-h-full min-w-full shrink-0">
          <img
            src={featuresBgShardSvg}
            alt=""
            width={3370}
            height={3961}
            className="pointer-events-none absolute block max-w-none"
            style={{
              left: '-39.7396%',
              top: '-133.4259%',
              width: '175.5208%',
              height: '366.7593%',
            }}
          />
        </div>
      </div>

      {/* Layer 2: Horizontal Card Deck gliding straight in OVER hero text -> parting -> expanding into 600x800 Membership Card */}
      <div
        className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        style={{
          transform: `scale(${cardScale})`,
          transformOrigin: 'center center',
        }}
      >
        {DECK_SLOTS.map((slot) => {
          if (!slot.isHero) {
            return (
              <div
                key={slot.id}
                ref={(el) => {
                  slotRefs.current[slot.index] = el;
                }}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -ml-[100px] -mt-[133.5px] h-[267px] w-[200px] select-none will-change-transform"
              >
                <div className="absolute inset-[-4.49%_-33%_-112.36%_-33%]">
                  <img
                    src={slot.src}
                    alt=""
                    width={332}
                    height={579}
                    className="block h-full w-full max-w-none"
                  />
                </div>
              </div>
            );
          }

          return (
            <div
              key={slot.id}
              ref={(el) => {
                slotRefs.current[slot.index] = el;
              }}
              className={`absolute left-1/2 top-1/2 z-20 -ml-[300px] -mt-[400px] h-[800px] w-[600px] will-change-transform ${
                timelineReady ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <div
                ref={cardTiltRef}
                className="h-full w-full will-change-transform"
              >
                <div
                  ref={cardRef}
                  onPointerEnter={handleCardPointerEnter}
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                  className="membership-card relative overflow-hidden"
                >
                  {/* Inner glowing geometric Spirit shard silhouette */}
                  <div
                    ref={accentRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[-1px] left-[-13px] z-0 h-[1537px] w-[1624px] select-none will-change-transform"
                  >
                    <img
                      src={cardAccentSilhouetteSvg}
                      alt=""
                      width={1624}
                      height={1537}
                      className="block h-full w-full"
                    />
                  </div>

                  {/* Moving specular glass sheen (smoothly interpolated via GSAP quickTo) */}
                  <div
                    ref={sheenRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[1] opacity-0"
                  />

                  {/* Top-left Spirit Select full wordmark */}
                  <div
                    ref={logoRef}
                    className="pointer-events-none absolute left-[41px] top-[31px] z-10 h-[72px] w-[138px] select-none"
                    aria-label="Spirit Select"
                  >
                    <div className="absolute inset-[9.66%_26.49%_38.21%_0]">
                      <img
                        src={cardSpiritTextSvg}
                        alt=""
                        width={101}
                        height={38}
                        className="block h-full w-full"
                      />
                    </div>
                    <div className="absolute inset-[76.87%_3.2%_0_0]">
                      <img
                        src={cardSelectTextSvg}
                        alt=""
                        width={134}
                        height={17}
                        className="block h-full w-full"
                      />
                    </div>
                    <div className="absolute inset-[0_0.66%_38.21%_73.51%]">
                      <img
                        src={cardLogoIconSvg}
                        alt=""
                        width={36}
                        height={44}
                        className="block h-full w-full"
                      />
                    </div>
                  </div>

                  {/* Center interactive features list with 1px progress timelines */}
                  <div
                    onMouseEnter={handleListMouseEnter}
                    onMouseLeave={handleListMouseLeave}
                    className="absolute left-1/2 top-[calc(50%+0.5px)] z-10 flex w-[600px] -translate-x-1/2 -translate-y-1/2 flex-col items-start px-[42px]"
                  >
                    {FEATURES.map((feature, idx) => {
                      const isActive = idx === activeIndex;
                      const isLast = idx === TOTAL - 1;

                      return (
                        <div key={feature.id} className="w-full">
                          <div
                            ref={(el) => {
                              contentRowRefs.current[idx] = el;
                            }}
                            className="w-full"
                            style={{
                              paddingTop: idx === 0 ? 0 : 'var(--feature-gap)',
                              paddingBottom: 'var(--feature-gap)',
                            }}
                          >
                            <button
                              ref={(el) => {
                                buttonRefs.current[idx] = el;
                              }}
                              type="button"
                              onClick={() => handleSelect(idx)}
                              onKeyDown={(e) => handleKeyDown(e, idx)}
                              aria-expanded={isActive}
                              aria-controls={`feature-caption-${feature.id}`}
                              className={`feature-title-btn m-0 block w-fit border-0 bg-transparent p-0 text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730] ${
                                isActive ? 'cursor-default' : 'cursor-pointer'
                              }`}
                            >
                              <span
                                className="feature-title-text"
                                data-state={isActive ? 'active' : 'inactive'}
                              >
                                {feature.title}
                              </span>
                            </button>

                            <div
                              id={`feature-caption-${feature.id}`}
                              className="feature-accordion"
                              data-open={isActive ? 'true' : 'false'}
                            >
                              <div className="feature-accordion-inner">
                                <p className="feature-caption m-0">
                                  {feature.description}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div
                            ref={(el) => {
                              dividerRefs.current[idx] = el;
                            }}
                            aria-hidden="true"
                            className={`feature-divider transition-opacity duration-300 ${
                              isLast
                                ? isActive
                                  ? 'opacity-100'
                                  : 'opacity-0'
                                : 'opacity-100'
                            }`}
                          >
                            <div
                              ref={(el) => {
                                progressRefs.current[idx] = el;
                              }}
                              className="feature-timeline-fill"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Geist Mono footer */}
                  <div
                    ref={footerRef}
                    className="membership-card-footer pointer-events-none absolute left-[41px] top-[733px] z-10 flex w-[516px] items-center justify-between whitespace-nowrap select-none"
                  >
                    <span>MEMBERSHIP CARD</span>
                    <span className="tabular-nums">0000</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Layer 1: Start Hero Typography & CTA — glides smoothly upward with blur underneath the entering cards */}
      <div
        ref={heroGroupRef}
        className={`relative z-10 flex flex-col items-center px-6 text-center will-change-transform ${
          heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Horizontal SPIRIT ★ SELECT wordmark */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[0] = el;
          }}
          className="relative mb-8 select-none"
          style={{
            width: 'clamp(240px, 20.833vw, 400px)',
            aspectRatio: '400 / 42',
          }}
          aria-label="Spirit Select"
        >
          <div className="absolute inset-[0.02%_66.08%_-0.05%_0]">
            <img
              src={heroSpiritTextSvg}
              alt=""
              width={136}
              height={42}
              className="block h-full w-full"
            />
          </div>
          <div className="absolute inset-[25.2%_0_25.12%_50.01%]">
            <img
              src={heroSelectTextSvg}
              alt=""
              width={200}
              height={21}
              className="block h-full w-full"
            />
          </div>
          <div className="absolute inset-[-18.53%_52.08%_-0.05%_36.01%]">
            <img
              src={heroLogoIconSvg}
              alt=""
              width={48}
              height={50}
              className="block h-full w-full"
            />
          </div>
        </div>

        {/* Hero Headline */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[1] = el;
          }}
        >
          <h1 className="hero-headline m-0 whitespace-nowrap">
            <span className="block">Будь ближе</span>
            <span className="block">к Team Spirit.</span>
          </h1>
        </div>

        {/* Hero Subtitle */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[2] = el;
          }}
          className="mt-6 max-w-[min(720px,90vw)]"
        >
          <p className="hero-subtitle m-0">
            Подписка для фанатов клуба. Ранний доступ к мерчу, скидка 10%,
            вопросы игрокам и голосования.
          </p>
        </div>

        {/* Hero Pill CTA (exact Figma 17:1339: no border, proportional 18/20/42 padding, bottom-lit gradient) */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[3] = el;
          }}
          className="mt-10"
        >
          <button
            type="button"
            onClick={onCtaClick}
            className="hero-cta-pill cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
          >
            Оформить подписку
          </button>
        </div>
      </div>

      {/* Whisper-subtle scroll cue */}
      <div
        ref={scrollHintRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-7 left-1/2 z-20 -translate-x-1/2 select-none"
      >
        <div
          ref={scrollHintInnerRef}
          className="flex flex-col items-center gap-2 opacity-0"
        >
          <span className="text-[11px] font-medium tracking-[0.14em] text-[#d3ddf8]/80 uppercase">
            Листай вниз
          </span>
          <span className="h-6 w-px bg-gradient-to-b from-[#d3ddf8]/70 to-transparent" />
        </div>
      </div>
    </section>
  );
}
