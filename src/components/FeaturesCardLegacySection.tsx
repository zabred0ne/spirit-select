import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { FEATURES } from '../data/features';
import { CollectibleCard, type CardVariant } from './CollectibleCard';
import { CtaButton } from './CtaButton';
import featuresBgShardSvg from '../assets/features-bg-shard.svg';
import heroSpiritTextSvg from '../assets/hero-spirit-text.svg';
import heroSelectTextSvg from '../assets/hero-select-text.svg';
import heroLogoIconSvg from '../assets/hero-logo-icon.svg';
import cardAccentSilhouetteSvg from '../assets/card-accent-silhouette.svg';
import cardSpiritTextSvg from '../assets/card-spirit-text.svg';
import cardSelectTextSvg from '../assets/card-select-text.svg';
import cardLogoIconSvg from '../assets/card-logo-icon.svg';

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
  depthOffset: number; // extra px above top viewport edge before falling
  startScale: number; // optical depth scale (< 1 distant, > 1 close foreground)
  startBlur: number; // foreground lens bokeh blur in px (closer cards = stronger blur, rack-focuses to 0)
  depthZ: number; // stacking order during cascade (foreground cards sit above distant ones)
  isHero: boolean;
  variant: CardVariant;
}

const DECK_SLOTS: DeckSlot[] = [
  { id: 'c-0', index: 0, lineOffsetIndex: -6, startP: 0.14, depthOffset: 260, startScale: 1.16, startBlur: 5, depthZ: 30, isHero: false, variant: 'cobalt-prism' },
  { id: 'c-1', index: 1, lineOffsetIndex: -5, startP: 0.04, depthOffset: 75, startScale: 0.82, startBlur: 0, depthZ: 10, isHero: false, variant: 'frost-white' },
  { id: 'c-2', index: 2, lineOffsetIndex: -4, startP: 0.0, depthOffset: 15, startScale: 0.76, startBlur: 0, depthZ: 10, isHero: false, variant: 'midnight-cyan' },
  { id: 'c-3', index: 3, lineOffsetIndex: -3, startP: 0.16, depthOffset: 300, startScale: 1.2, startBlur: 6.5, depthZ: 30, isHero: false, variant: 'aurora-ice' },
  { id: 'c-4', index: 4, lineOffsetIndex: -2, startP: 0.22, depthOffset: 460, startScale: 1.3, startBlur: 9.5, depthZ: 35, isHero: false, variant: 'twilight-chrome' },
  { id: 'c-5', index: 5, lineOffsetIndex: -1, startP: 0.1, depthOffset: 170, startScale: 1.07, startBlur: 2.5, depthZ: 25, isHero: false, variant: 'glacier' },
  { id: 'c-6', index: 6, lineOffsetIndex: 0, startP: 0.05, depthOffset: 90, startScale: 0.94, startBlur: 0, depthZ: 20, isHero: true, variant: 'obsidian' },
  { id: 'c-7', index: 7, lineOffsetIndex: 1, startP: 0.13, depthOffset: 240, startScale: 1.12, startBlur: 4, depthZ: 25, isHero: false, variant: 'arctic-mist' },
  { id: 'c-8', index: 8, lineOffsetIndex: 2, startP: 0.02, depthOffset: 40, startScale: 0.8, startBlur: 0, depthZ: 10, isHero: false, variant: 'cobalt-prism' },
  { id: 'c-9', index: 9, lineOffsetIndex: 3, startP: 0.19, depthOffset: 380, startScale: 1.25, startBlur: 8, depthZ: 30, isHero: false, variant: 'frost-white' },
  { id: 'c-10', index: 10, lineOffsetIndex: 4, startP: 0.07, depthOffset: 110, startScale: 0.92, startBlur: 0, depthZ: 15, isHero: false, variant: 'midnight-cyan' },
  { id: 'c-11', index: 11, lineOffsetIndex: 5, startP: 0.17, depthOffset: 340, startScale: 1.22, startBlur: 7, depthZ: 30, isHero: false, variant: 'aurora-ice' },
  { id: 'c-12', index: 12, lineOffsetIndex: 6, startP: 0.06, depthOffset: 95, startScale: 0.84, startBlur: 0, depthZ: 10, isHero: false, variant: 'twilight-chrome' },
];

// 24 extra multi-depth passing cards (2 additional waves -> 37 cards total) that rain all the way through
// the viewport from top to bottom and clear out right as the 13 main DECK_SLOTS settle into the aligned line.
interface RainCard {
  id: string;
  index: number;
  x: number; // horizontal position in deck coordinates (half-stride & organic offsets between main columns)
  startP: number; // scroll progress when this rain card enters above top edge
  endP: number; // scroll progress when this rain card fully clears below bottom edge
  scale: number; // optical depth scale (0.58 far .. 1.46 close foreground)
  blur: number; // foreground bokeh blur (0 for far/mid, 5..10.5px for near foreground)
  opacity: number; // subtle atmospheric depth for distant cards
  depthZ: number; // stacking plane (5 far, 18 mid, 36-38 near foreground)
  variant: CardVariant;
}

const RAIN_CARDS: RainCard[] = [
  // Distant background shower (8 cards: small, crisp, slower drift behind main deck)
  { id: 'r-0', index: 0, x: -1190, startP: 0.01, endP: 0.48, scale: 0.62, blur: 0, opacity: 0.82, depthZ: 5, variant: 'glacier' },
  { id: 'r-1', index: 1, x: -830, startP: 0.06, endP: 0.53, scale: 0.68, blur: 0, opacity: 0.86, depthZ: 5, variant: 'obsidian' },
  { id: 'r-2', index: 2, x: -510, startP: 0.0, endP: 0.45, scale: 0.6, blur: 0, opacity: 0.8, depthZ: 5, variant: 'arctic-mist' },
  { id: 'r-3', index: 3, x: -155, startP: 0.08, endP: 0.54, scale: 0.66, blur: 0, opacity: 0.85, depthZ: 5, variant: 'cobalt-prism' },
  { id: 'r-4', index: 4, x: 165, startP: 0.02, endP: 0.49, scale: 0.64, blur: 0, opacity: 0.84, depthZ: 5, variant: 'frost-white' },
  { id: 'r-5', index: 5, x: 525, startP: 0.1, endP: 0.55, scale: 0.7, blur: 0, opacity: 0.88, depthZ: 5, variant: 'twilight-chrome' },
  { id: 'r-6', index: 6, x: 845, startP: 0.03, endP: 0.47, scale: 0.6, blur: 0, opacity: 0.8, depthZ: 5, variant: 'aurora-ice' },
  { id: 'r-7', index: 7, x: 1185, startP: 0.09, endP: 0.54, scale: 0.67, blur: 0, opacity: 0.86, depthZ: 5, variant: 'midnight-cyan' },

  // Midground shower (8 cards: crisp medium scale, steady cascade woven between main row)
  { id: 'r-8', index: 8, x: -1030, startP: 0.03, endP: 0.41, scale: 0.9, blur: 0, opacity: 1, depthZ: 18, variant: 'twilight-chrome' },
  { id: 'r-9', index: 9, x: -690, startP: 0.11, endP: 0.5, scale: 0.96, blur: 0, opacity: 1, depthZ: 18, variant: 'frost-white' },
  { id: 'r-10', index: 10, x: -340, startP: 0.01, endP: 0.37, scale: 0.88, blur: 0, opacity: 1, depthZ: 18, variant: 'midnight-cyan' },
  { id: 'r-11', index: 11, x: -45, startP: 0.13, endP: 0.51, scale: 1.02, blur: 0, opacity: 1, depthZ: 18, variant: 'aurora-ice' },
  { id: 'r-12', index: 12, x: 295, startP: 0.04, endP: 0.42, scale: 0.92, blur: 0, opacity: 1, depthZ: 18, variant: 'obsidian' },
  { id: 'r-13', index: 13, x: 635, startP: 0.14, endP: 0.52, scale: 0.98, blur: 0, opacity: 1, depthZ: 18, variant: 'glacier' },
  { id: 'r-14', index: 14, x: 960, startP: 0.02, endP: 0.39, scale: 0.88, blur: 0, opacity: 1, depthZ: 18, variant: 'cobalt-prism' },
  { id: 'r-15', index: 15, x: 1260, startP: 0.12, endP: 0.49, scale: 0.94, blur: 0, opacity: 1, depthZ: 18, variant: 'arctic-mist' },

  // Foreground fast bokeh shower (8 cards: oversized, optical blur, rapid parallax streaks right past the lens)
  { id: 'r-16', index: 16, x: -1120, startP: 0.07, endP: 0.37, scale: 1.32, blur: 7.5, opacity: 1, depthZ: 37, variant: 'aurora-ice' },
  { id: 'r-17', index: 17, x: -755, startP: 0.01, endP: 0.3, scale: 1.44, blur: 10, opacity: 1, depthZ: 38, variant: 'cobalt-prism' },
  { id: 'r-18', index: 18, x: -390, startP: 0.17, endP: 0.47, scale: 1.28, blur: 6.5, opacity: 1, depthZ: 36, variant: 'glacier' },
  { id: 'r-19', index: 19, x: -95, startP: 0.03, endP: 0.32, scale: 1.4, blur: 9, opacity: 1, depthZ: 38, variant: 'midnight-cyan' },
  { id: 'r-20', index: 20, x: 220, startP: 0.2, endP: 0.5, scale: 1.34, blur: 8, opacity: 1, depthZ: 37, variant: 'arctic-mist' },
  { id: 'r-21', index: 21, x: 580, startP: 0.05, endP: 0.35, scale: 1.46, blur: 10.5, opacity: 1, depthZ: 38, variant: 'twilight-chrome' },
  { id: 'r-22', index: 22, x: 910, startP: 0.18, endP: 0.48, scale: 1.3, blur: 7, opacity: 1, depthZ: 36, variant: 'frost-white' },
  { id: 'r-23', index: 23, x: 1230, startP: 0.02, endP: 0.32, scale: 1.38, blur: 8.5, opacity: 1, depthZ: 37, variant: 'obsidian' },
];

const getCardScale = () => {
  const isCompact = window.innerWidth < 640;
  const availH = window.innerHeight - (isCompact ? 92 : 116);
  const availW = window.innerWidth - (isCompact ? 24 : 32);
  return Math.max(
    0.42,
    Number(Math.min(1, availH / 800, availW / 600).toFixed(4))
  );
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

export function FeaturesCardLegacySection({ onCtaClick }: FeaturesSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const heroGroupRef = useRef<HTMLDivElement>(null);
  const heroMountItemsRef = useRef<(HTMLDivElement | null)[]>([]);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const scrollHintInnerRef = useRef<HTMLDivElement>(null);

  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rainRefs = useRef<(HTMLDivElement | null)[]>([]);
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
        rainRefs.current.forEach((rainEl) => {
          if (!rainEl) return;
          gsap.set(rainEl, { opacity: 0, visibility: 'hidden', filter: 'none' });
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

        // Smoothly interpolated specular sheen coordinates & opacity via CSS custom properties,
        // batched once per frame in onIdleTick (avoids 3x/frame radial-gradient string rebuilds)
        const sheenState = { x: 50, y: 50, opacity: 0 };
        let sheenDirty = true;
        const markSheenDirty = () => {
          sheenDirty = true;
        };
        const flushSheen = () => {
          if (!sheenDirty || !sheenRef.current) return;
          sheenDirty = false;
          sheenRef.current.style.setProperty('--sx', `${sheenState.x.toFixed(1)}%`);
          sheenRef.current.style.setProperty('--sy', `${sheenState.y.toFixed(1)}%`);
          sheenRef.current.style.opacity = sheenState.opacity.toFixed(3);
        };
        flushSheen();

        sheenXToRef.current = gsap.quickTo(sheenState, 'x', {
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: markSheenDirty,
        });
        sheenYToRef.current = gsap.quickTo(sheenState, 'y', {
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: markSheenDirty,
        });
        sheenAlphaToRef.current = gsap.quickTo(sheenState, 'opacity', {
          duration: 0.42,
          ease: 'power2.out',
          onUpdate: markSheenDirty,
        });

        let lastHeroInteractive = true;
        const rainVisible = Array.from({ length: RAIN_CARDS.length }, () => false);
        const wingHidden = Array.from({ length: DECK_SLOTS.length }, () => false);

        // Cached viewport metrics prevent synchronous layout reads (section.clientHeight) inside per-frame applyProgress
        const layoutMetrics = {
          scale: getCardScale(),
          stageH: Math.max(
            window.innerHeight,
            section.clientHeight || window.innerHeight
          ),
          viewW: window.innerWidth,
        };
        const syncLayoutMetrics = () => {
          layoutMetrics.scale = getCardScale();
          layoutMetrics.stageH = Math.max(
            window.innerHeight,
            section.clientHeight || window.innerHeight
          );
          layoutMetrics.viewW = window.innerWidth;
        };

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

          // Act 1: Multi-depth parallax card rain from TOP to BOTTOM:
          // - 24 passing RAIN_CARDS stream all the way through the viewport across 3 depth planes (far, mid, near bokeh)
          // - 13 main DECK_SLOTS emerge inside the rain, decelerate, rack-focus & converge into y = 0 at ALIGN_END_P (0.54)
          const { scale: scaleNow, stageH, viewW } = layoutMetrics;
          const halfDeckViewportH = stageH / 2 / scaleNow;
          const halfDeckViewportW = viewW / 2 / scaleNow + 140;
          const baseTopY = halfDeckViewportH + 340;

          RAIN_CARDS.forEach((rain) => {
            const el = rainRefs.current[rain.index];
            if (!el) return;

            const offscreenX =
              Math.abs(rain.x) - 120 * rain.scale > halfDeckViewportW;

            if (offscreenX || p <= rain.startP || p >= rain.endP) {
              if (rainVisible[rain.index]) {
                rainVisible[rain.index] = false;
                gsap.set(el, {
                  visibility: 'hidden',
                  opacity: 0,
                  filter: 'none',
                });
              }
              return;
            }

            rainVisible[rain.index] = true;
            const rainT = (p - rain.startP) / (rain.endP - rain.startP);
            const startY = -(halfDeckViewportH + 340 * rain.scale);
            const endY = halfDeckViewportH + 220 * rain.scale;
            const y = lerp(startY, endY, rainT);

            gsap.set(el, {
              visibility: 'visible',
              x: rain.x,
              y,
              scale: rain.scale,
              opacity: rain.opacity,
              zIndex: rain.depthZ,
              filter: rain.blur > 0 ? `blur(${rain.blur}px)` : 'none',
            });
          });

          // Act 2: Side wings part cleanly outward & Hero Dark Card expands 200x267 -> 600x800 (0.56 -> 0.78)
          const expandT = easeInOutExpo(clamp01((p - 0.56) / 0.22));

          DECK_SLOTS.forEach((slot) => {
            const el = slotRefs.current[slot.index];
            if (!el) return;

            if (!slot.isHero) {
              const dist = Math.abs(slot.lineOffsetIndex);
              const partStart = 0.55 + (dist - 1) * 0.01;
              const partT = easeInOutCubic(clamp01((p - partStart) / 0.21));
              if (partT >= 1) {
                if (!wingHidden[slot.index]) {
                  wingHidden[slot.index] = true;
                  gsap.set(el, {
                    visibility: 'hidden',
                    opacity: 0,
                    filter: 'none',
                  });
                }
                return;
              }
            }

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

              if (Math.abs(x) - 130 * scale > halfDeckViewportW) {
                if (!wingHidden[slot.index]) {
                  wingHidden[slot.index] = true;
                  gsap.set(el, {
                    visibility: 'hidden',
                    opacity: 0,
                    filter: 'none',
                  });
                }
                return;
              }
            }

            const wasHidden = wingHidden[slot.index];
            wingHidden[slot.index] = false;

            gsap.set(el, {
              ...(wasHidden ? { visibility: 'visible' } : {}),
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
          flushSheen();

          if (
            document.hidden ||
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
          end: () =>
            `+=${Math.round(
              window.innerHeight * (window.innerWidth < 768 ? 2.15 : 2.75)
            )}`,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            scrubProgressTo(self.progress);
          },
          onRefresh: (self) => {
            syncLayoutMetrics();
            scrubState.progress = self.progress;
            applyProgress(self.progress);
          },
        });

        scrubState.progress = pinTrigger.progress;
        applyProgress(pinTrigger.progress);

        const onTeleported = () => {
          syncLayoutMetrics();
          scrubProgressTo(pinTrigger.progress);
          scrubProgressTo.tween.progress(1);
          scrubState.progress = pinTrigger.progress;
          applyProgress(pinTrigger.progress);
        };
        window.addEventListener('spirit:teleported', onTeleported);
        window.addEventListener('resize', syncLayoutMetrics, { passive: true });

        const rafId = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          cancelAnimationFrame(rafId);
          window.removeEventListener('spirit:teleported', onTeleported);
          window.removeEventListener('resize', syncLayoutMetrics);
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

  // Pause auto-advance timeline whenever Features leaves viewport or tab becomes hidden
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const syncTimelinePlayback = () => {
      const tw = progressTweenRef.current;
      if (!tw) return;
      if (isInViewRef.current && !isHoveredRef.current && !document.hidden) {
        tw.resume();
      } else {
        tw.pause();
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isInViewRef.current = entries[0]?.isIntersecting ?? true;
        syncTimelinePlayback();
      },
      { threshold: 0.25 }
    );

    io.observe(el);
    document.addEventListener('visibilitychange', syncTimelinePlayback);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', syncTimelinePlayback);
    };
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

  const handleCardPointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !isExpandedRef.current) return;
    isPointerOverCardRef.current = true;
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !isExpandedRef.current) return;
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

  const handleCardPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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
    if (
      !isExpandedRef.current ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }
    isHoveredRef.current = true;
    progressTweenRef.current?.pause();
  };

  const handleListMouseLeave = () => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }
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
      className="relative z-[1] h-lvh min-h-[560px] w-full overflow-hidden bg-[#050710]"
    >
      <div
        data-transition-stage="features"
        className="features-canvas relative flex h-full w-full items-center justify-center overflow-hidden"
      >
      {/* Layer 0: Clean Figma geometric diagonal shard vector (24:38), constant beneath the subtle noise tile */}
      <div
        aria-hidden="true"
        className="hero-shard-fade pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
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

      {/* Layer 2: Multi-depth Card Rain (24 passing + 13 main aligned deck) -> parting -> expanding into 600x800 Membership Card */}
      <div
        className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        style={{
          transform: `scale(${cardScale})`,
          transformOrigin: 'center center',
        }}
      >
        {RAIN_CARDS.map((rain) => (
          <div
            key={rain.id}
            ref={(el) => {
              rainRefs.current[rain.index] = el;
            }}
            aria-hidden="true"
            className="pointer-events-none invisible absolute left-1/2 top-1/2 -ml-[100px] -mt-[133.5px] h-[267px] w-[200px] select-none will-change-transform"
          >
            <CollectibleCard variant={rain.variant} />
          </div>
        ))}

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
                <CollectibleCard variant={slot.variant} />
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

                  {/* Moving specular glass sheen (CSS variables updated at most once per frame) */}
                  <div
                    ref={sheenRef}
                    aria-hidden="true"
                    className="card-sheen pointer-events-none absolute inset-0 z-[1] opacity-0"
                  />

                  {/* Top-left Spirit Select full wordmark (exact Figma 35:1002: 164x72 at left 42, top 32) */}
                  <div
                    ref={logoRef}
                    className="pointer-events-none absolute left-[42px] top-[32px] z-10 h-[72px] w-[164px] select-none"
                    aria-label="Spirit Select"
                  >
                    <div className="absolute inset-[9.67%_26%_38.22%_0]">
                      <img
                        src={cardSpiritTextSvg}
                        alt=""
                        width={121}
                        height={38}
                        className="block h-full w-full"
                      />
                    </div>
                    <div className="absolute inset-[76.89%_2.56%_0_0]">
                      <img
                        src={cardSelectTextSvg}
                        alt=""
                        width={160}
                        height={17}
                        className="block h-full w-full"
                      />
                    </div>
                    <div className="absolute inset-[0_0_38.22%_74%]">
                      <img
                        src={cardLogoIconSvg}
                        alt=""
                        width={42}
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
                              className={`feature-title-btn m-0 block w-fit overflow-visible border-0 bg-transparent p-0 text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730] ${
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
                                  {feature.descriptionLines.map((line, lineIdx) => (
                                    <Fragment key={lineIdx}>
                                      {lineIdx > 0 && (
                                        <>
                                          <br className="hidden sm:inline" />
                                          <span className="sm:hidden"> </span>
                                        </>
                                      )}
                                      {line}
                                    </Fragment>
                                  ))}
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
        className={`relative z-10 flex w-full flex-col items-center px-5 pb-[8svh] text-center sm:px-6 md:pb-0 will-change-transform ${
          heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Horizontal SPIRIT ★ SELECT wordmark */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[0] = el;
          }}
          className="relative mb-[clamp(24px,3.2svh,30px)] w-[clamp(205px,56vw,280px)] select-none md:mb-[clamp(28px,3.889svh,42px)] md:w-[clamp(240px,20.833vw,400px)]"
          style={{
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
          <div
            className="absolute"
            style={{
              left: '35.75%',
              top: '-19.0476%',
              width: '12.5%',
              height: '119.0476%',
            }}
          >
            <img
              src={heroLogoIconSvg}
              alt=""
              width={50}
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
            <span className="block">к Team Spirit</span>
          </h1>
        </div>

        {/* Hero Subtitle */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[2] = el;
          }}
          className="mt-[clamp(18px,2.6svh,24px)] max-w-[min(720px,90vw)] md:mt-[clamp(20px,2.963svh,32px)]"
        >
          <p className="hero-subtitle m-0 text-pretty">
            Подписка для фанатов клуба. Ранний доступ к мерчу, скидка 10%,
            вопросы игрокам и голосования.
          </p>
        </div>

        {/* Hero Pill CTA & starting price caption (exact Figma 35:1074) */}
        <div
          ref={(el) => {
            heroMountItemsRef.current[3] = el;
          }}
          className="mt-[clamp(28px,3.6svh,36px)] flex w-full flex-col items-center gap-4 sm:max-w-[314px] sm:gap-[20px] md:mt-[clamp(28px,3.889svh,42px)]"
        >
          <CtaButton
            onClick={onCtaClick}
            className="w-full cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
          />
          <p className="pricing-copy m-0 text-center text-[#d3ddf8] tabular-nums">
            от 350 ₽ / месяц
          </p>
        </div>
      </div>

      {/* Whisper-subtle scroll cue */}
      <div
        ref={scrollHintRef}
        aria-hidden="true"
        className="scroll-hint-pos pointer-events-none absolute inset-x-0 z-20 flex justify-center select-none"
      >
        <div
          ref={scrollHintInnerRef}
          className="flex flex-col items-center gap-1.5 opacity-0"
        >
          <span className="text-[11px] font-medium tracking-[0.14em] text-white/85 uppercase">
            Листай вниз
          </span>
          <svg
            width="18"
            height="12"
            viewBox="0 0 18 12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="scroll-hint-chevron block text-white/90"
          >
            <path
              d="M2 2.5L9 9.5L16 2.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      </div>
    </section>
  );
}
