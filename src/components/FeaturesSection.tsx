import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { FEATURES } from '../data/features';
import {
  applySplitKerning,
  measureUnsplitGlyphPositions,
} from '../lib/splitKerning';
import { CtaButton } from './CtaButton';
import featuresBgShardSvg from '../assets/features-bg-shard.svg';
import heroSpiritTextSvg from '../assets/hero-spirit-text.svg';
import heroSelectTextSvg from '../assets/hero-select-text.svg';
import heroLogoIconSvg from '../assets/hero-logo-icon.svg';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const TOTAL = FEATURES.length;
const ITEM_DURATION_SEC = 3.4;
const FEATURES_REST_P = 0.96;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function syncHeroLineGradient(lineEl: HTMLElement, chars: Element[]) {
  if (!chars.length) return;
  const lineRect = lineEl.getBoundingClientRect();
  if (lineRect.width <= 0) return;

  const rects = chars.map((ch) => (ch as HTMLElement).getBoundingClientRect());
  let minLeft = lineRect.left;
  let maxRight = lineRect.right;
  for (const r of rects) {
    if (r.left < minLeft) minLeft = r.left;
    if (r.right > maxRight) maxRight = r.right;
  }

  const lineWidthPx = `${Math.ceil(maxRight - minLeft + 4)}px`;
  chars.forEach((ch, idx) => {
    const el = ch as HTMLElement;
    const offsetX = -(rects[idx].left - minLeft);
    el.style.setProperty('--line-w', lineWidthPx);
    el.style.setProperty('--char-x', `${offsetX.toFixed(2)}px`);
  });
}

interface FeaturesSectionProps {
  onCtaClick?: () => void;
  onScrollToY?: (
    y: number,
    options?: {
      duration?: number;
      easing?: (t: number) => number;
      lock?: boolean;
      force?: boolean;
      onComplete?: () => void;
    }
  ) => void;
}

export function FeaturesSection({
  onCtaClick,
  onScrollToY,
}: FeaturesSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const shardMotionRef = useRef<HTMLDivElement>(null);
  const heroGroupRef = useRef<HTMLDivElement>(null);
  const heroLogoRef = useRef<HTMLDivElement>(null);
  const heroHeadlineRef = useRef<HTMLHeadingElement>(null);
  const heroLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const heroSubtitleRef = useRef<HTMLParagraphElement>(null);
  const heroCtaRef = useRef<HTMLDivElement>(null);
  const heroPriceRef = useRef<HTMLParagraphElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const scrollHintInnerRef = useRef<HTMLDivElement>(null);

  const listWrapRef = useRef<HTMLDivElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const contentRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dividerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressRefs = useRef<(HTMLDivElement | null)[]>([]);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const mountTlRef = useRef<gsap.core.Timeline | null>(null);
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const onScrollToYRef = useRef(onScrollToY);
  onScrollToYRef.current = onScrollToY;

  const isManualPausedRef = useRef(false);
  const isInViewRef = useRef(true);
  const isRevealedRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [timelineReady, setTimelineReady] = useState(false);
  const [heroInteractive, setHeroInteractive] = useState(true);
  const [fontsReady, setFontsReady] = useState(false);
  const [heroReady, setHeroReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setFontsReady(true);
      });
    } else {
      setFontsReady(true);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Unified optical-blur Hero entrance (matches Pricing & FAQ un-blur rhythm + gentle letter-by-letter headline wave)
  useGSAP(
    () => {
      if (!fontsReady) return;

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      const scrolledDown = window.scrollY >= window.innerHeight * 0.3;

      if (prefersReduced || scrolledDown) {
        setHeroReady(true);
        if (scrollHintInnerRef.current) {
          gsap.set(scrollHintInnerRef.current, {
            opacity: scrolledDown || prefersReduced ? 0 : 0.85,
          });
        }
        return;
      }

      const logoEl = heroLogoRef.current;
      const headlineEl = heroHeadlineRef.current;
      const lineEls = heroLineRefs.current.filter(Boolean) as HTMLSpanElement[];
      const subtitleEl = heroSubtitleRef.current;
      const ctaEl = heroCtaRef.current;
      const priceEl = heroPriceRef.current;
      const chevronEl = scrollHintInnerRef.current;

      const headlineSplits: SplitText[] = [];
      let splitsReverted = false;

      const revertSplits = () => {
        if (splitsReverted) return;
        splitsReverted = true;
        headlineSplits.forEach((s) => s.revert());
        if (headlineEl) {
          headlineEl.removeAttribute('data-split');
        }
      };

      if (headlineEl && lineEls.length) {
        const snapshots = lineEls.map((lineEl) =>
          measureUnsplitGlyphPositions(lineEl)
        );
        headlineEl.setAttribute('data-split', 'true');
        lineEls.forEach((lineEl, idx) => {
          const split = SplitText.create(lineEl, {
            type: 'chars',
            charsClass: 'hero-headline-char',
            aria: 'auto',
          });
          applySplitKerning(split.chars, snapshots[idx]);
          syncHeroLineGradient(lineEl, split.chars);
          headlineSplits.push(split);
        });
      }

      setHeroReady(true);

      const tl = gsap.timeline({
        onComplete: () => {
          revertSplits();
          mountTlRef.current = null;
        },
      });
      mountTlRef.current = tl;

      // 1. Wordmark rises softly out of optical blur
      if (logoEl) {
        tl.fromTo(
          logoEl,
          { y: 22, opacity: 0, filter: 'blur(8px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.78,
            ease: 'power3.out',
            clearProps: 'transform,filter',
          },
          0.04
        );
      }

      // 2. Headline crystallizes letter-by-letter in a smooth staircase wave with optical blur
      headlineSplits.forEach((split, lineIdx) => {
        if (!split.chars.length) return;
        tl.fromTo(
          split.chars,
          { y: 26, opacity: 0, filter: 'blur(10px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.78,
            stagger: 0.026,
            ease: 'power3.out',
            clearProps: 'transform,filter',
          },
          0.12 + lineIdx * 0.15
        );
      });

      // 3. Subtitle glides up softly from blur
      if (subtitleEl) {
        tl.fromTo(
          subtitleEl,
          { y: 22, opacity: 0, filter: 'blur(8px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.74,
            ease: 'power3.out',
            clearProps: 'transform,filter',
          },
          0.42
        );
      }

      // 4. Bottom CTA pill rises with subtle scale & blur (matches Pricing footer)
      if (ctaEl) {
        tl.fromTo(
          ctaEl,
          { y: 26, scale: 0.96, opacity: 0, filter: 'blur(8px)' },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.74,
            ease: 'power3.out',
            clearProps: 'transform,filter',
          },
          0.54
        );
      }

      // 5. Starting price caption softens into focus right beneath the CTA
      if (priceEl) {
        tl.fromTo(
          priceEl,
          { y: 16, opacity: 0, filter: 'blur(6px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.62,
            ease: 'power3.out',
            clearProps: 'transform,filter',
          },
          0.66
        );
      }

      // 6. Minimal downward chevron settles softly at the bottom edge
      if (chevronEl) {
        tl.fromTo(
          chevronEl,
          { opacity: 0, y: -6 },
          {
            opacity: 0.85,
            y: 0,
            duration: 0.55,
            ease: 'power2.out',
            clearProps: 'transform',
          },
          0.8
        );
      }

      return () => {
        tl.kill();
        if (mountTlRef.current === tl) {
          mountTlRef.current = null;
        }
        revertSplits();
      };
    },
    { scope: sectionRef, dependencies: [fontsReady] }
  );

  // Weighted 3D Orbital Plane Pivot between Start Hero and Features New (980px Figma layout)
  useGSAP(
    () => {
      const section = sectionRef.current;
      const heroGroup = heroGroupRef.current;
      const listWrap = listWrapRef.current;
      const shardMotion = shardMotionRef.current;
      const rows = contentRowRefs.current.filter(Boolean) as HTMLDivElement[];
      const dividers = dividerRefs.current.filter(Boolean) as HTMLDivElement[];

      if (!section || !listWrap || !rows.length) return;

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (heroGroup) {
          gsap.set(heroGroup, { opacity: 0, pointerEvents: 'none' });
        }
        if (scrollHintInnerRef.current) {
          gsap.set(scrollHintInnerRef.current, { opacity: 0 });
        }
        gsap.set(listWrap, { opacity: 1, visibility: 'visible' });
        gsap.set(rows, { y: 0, opacity: 1, rotationX: 0 });
        gsap.set(dividers, { scaleX: 1, opacity: 1 });
        setHeroInteractive(false);
        isRevealedRef.current = true;
        setTimelineReady(true);
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        let lastHeroInteractive = true;
        let lastListVisible = false;

        const applyProgress = (p: number) => {
          // 1. Scroll chevron fades smoothly at the very start
          if (scrollHintRef.current) {
            const hintFade = 1 - easeOutCubic(clamp01(p / 0.16));
            gsap.set(scrollHintRef.current, {
              opacity: hintFade,
              y: (1 - hintFade) * -10,
            });
          }

          const nextHeroInteractive = p < 0.22;
          if (nextHeroInteractive !== lastHeroInteractive) {
            lastHeroInteractive = nextHeroInteractive;
            setHeroInteractive(nextHeroInteractive);
          }

          // 2. Hero plane tilts softly backward along its upper hinge into depth
          const out = easeInOutSine(clamp01(p / 0.56));
          if (heroGroup) {
            const op = Math.pow(1 - out, 1.3);
            gsap.set(heroGroup, {
              y: -out * 130,
              scale: lerp(1, 0.88, out),
              rotationX: lerp(0, 22, out),
              transformOrigin: '50% 25%',
              opacity: op,
              filter:
                out > 0.01 ? `blur(${(out * 6).toFixed(1)}px)` : 'none',
              visibility: op > 0.005 ? 'visible' : 'hidden',
            });
          }

          // 3. Background diagonal Spirit shard shifts & pivots gently with the camera arc
          if (shardMotion) {
            const s = easeInOutSine(p);
            gsap.set(shardMotion, {
              y: lerp(0, -40, s),
              scale: lerp(1, 1.07, s),
              rotation: lerp(0, -3.2, s),
            });
          }

          // 4. Features plane swings smoothly up from below into flat alignment with trailing row inertia
          const listVisible = p > 0.22;
          if (listVisible !== lastListVisible) {
            lastListVisible = listVisible;
            gsap.set(listWrap, {
              visibility: listVisible ? 'visible' : 'hidden',
            });
          }

          const inPlane = easeOutCubic(clamp01((p - 0.22) / 0.66));
          gsap.set(listWrap, {
            y: (1 - inPlane) * 120,
            scale: lerp(0.92, 1, inPlane),
            rotationX: lerp(-16, 0, inPlane),
            transformOrigin: '50% 75%',
          });

          if (listVisible) {
            rows.forEach((rowEl, i) => {
              const start = 0.24 + i * 0.056;
              const t = easeOutCubic(clamp01((p - start) / 0.44));
              gsap.set(rowEl, {
                y: (1 - t) * 44,
                rotationX: lerp(-12, 0, t),
                transformOrigin: '50% 100%',
                opacity: t,
              });
            });

            dividers.forEach((divEl, i) => {
              const start = 0.28 + i * 0.054;
              const t = easeOutCubic(clamp01((p - start) / 0.42));
              gsap.set(divEl, {
                scaleX: t,
                opacity: t,
                transformOrigin: 'left center',
              });
            });
          } else {
            gsap.set(rows, { opacity: 0, y: 44, rotationX: -12 });
            gsap.set(dividers, { scaleX: 0, opacity: 0 });
          }

          // 5. Enable interactive auto-cycling timeline once list settles into view
          if (p >= 0.72 && !isRevealedRef.current) {
            isRevealedRef.current = true;
            setTimelineReady(true);
          } else if (p < 0.42 && isRevealedRef.current) {
            isRevealedRef.current = false;
            setTimelineReady(false);
          }
        };

        applyProgress(0);

        let stage: 'hero' | 'features' | 'transitioning' = 'hero';
        let transitionFallbackTimer: number | null = null;
        let cooldownUntil = 0;
        let isTouching = false;
        let lastP = 0;
        let lastDir = 1;

        const clearTransitionTimer = () => {
          if (transitionFallbackTimer !== null) {
            window.clearTimeout(transitionFallbackTimer);
            transitionFallbackTimer = null;
          }
        };

        const syncStageFromProgress = (p: number) => {
          stage = p >= 0.5 ? 'features' : 'hero';
        };

        const runAutoTransition = (target: 'features' | 'hero') => {
          if (stage === 'transitioning') return;
          stage = 'transitioning';
          clearTransitionTimer();

          const targetP = target === 'features' ? FEATURES_REST_P : 0;
          const targetY = st.start + (st.end - st.start) * targetP;
          const duration = target === 'features' ? 1.35 : 1.15;

          const finish = () => {
            clearTransitionTimer();
            stage = target;
            cooldownUntil = performance.now() + 200;
            lastP = st.progress;
          };

          if (onScrollToYRef.current) {
            onScrollToYRef.current(targetY, {
              duration,
              lock: true,
              force: true,
              easing: easeInOutCubic,
              onComplete: finish,
            });
          } else {
            window.scrollTo({ top: targetY, behavior: 'smooth' });
          }

          transitionFallbackTimer = window.setTimeout(() => {
            transitionFallbackTimer = null;
            if (stage === 'transitioning') {
              syncStageFromProgress(st.progress);
              cooldownUntil = performance.now() + 140;
              lastP = st.progress;
            }
          }, Math.round(duration * 1000) + 220);
        };

        const st = ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 1.15)}`,
          pin: true,
          anticipatePin: 1,
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            if (p > 0.01 && mountTlRef.current?.isActive()) {
              mountTlRef.current.progress(1);
            }
            applyProgress(p);

            const delta = p - lastP;
            if (Math.abs(delta) > 0.0005) {
              lastDir = delta > 0 ? 1 : -1;
            }
            lastP = p;

            if (stage === 'transitioning' || isTouching) return;
            if (performance.now() < cooldownUntil) return;

            if (
              stage === 'hero' &&
              lastDir > 0 &&
              p > 0.012 &&
              p < FEATURES_REST_P - 0.02
            ) {
              runAutoTransition('features');
              return;
            }

            if (stage === 'features' && lastDir < 0 && p < 0.86 && p > 0.02) {
              runAutoTransition('hero');
              return;
            }

            if (p <= 0.005) stage = 'hero';
            else if (p >= FEATURES_REST_P - 0.02) stage = 'features';
          },
          onRefresh: (self) => {
            clearTransitionTimer();
            lastP = self.progress;
            syncStageFromProgress(self.progress);
            applyProgress(self.progress);
          },
        });

        const onTouchStart = () => {
          isTouching = true;
        };
        const onTouchEnd = () => {
          isTouching = false;
          const p = st.progress;
          if (stage === 'transitioning') return;
          if (p > 0.02 && p < 0.88) {
            runAutoTransition(lastDir > 0 ? 'features' : 'hero');
          }
        };

        const onTeleported = () => {
          clearTransitionTimer();
          cooldownUntil = performance.now() + 200;
          lastP = st.progress;
          syncStageFromProgress(st.progress);
          if (mountTlRef.current?.isActive()) {
            mountTlRef.current.progress(1);
          }
          applyProgress(st.progress);
        };
        window.addEventListener('spirit:teleported', onTeleported);
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchend', onTouchEnd, { passive: true });
        window.addEventListener('touchcancel', onTouchEnd, { passive: true });

        return () => {
          clearTransitionTimer();
          window.removeEventListener('spirit:teleported', onTeleported);
          window.removeEventListener('touchstart', onTouchStart);
          window.removeEventListener('touchend', onTouchEnd);
          window.removeEventListener('touchcancel', onTouchEnd);
          st.kill();
        };
      });

      return () => {
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  // Pause auto-advance timeline when Features section scrolls out of viewport (and clear manual pause on exit)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        isInViewRef.current = visible;
        if (!visible) {
          isManualPausedRef.current = false;
          progressTweenRef.current?.pause();
        } else if (!isManualPausedRef.current) {
          progressTweenRef.current?.resume();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Touch devices: tapping outside the list unpauses manual pause
  useEffect(() => {
    const onOutsidePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !isManualPausedRef.current) return;
      const listEl = listContainerRef.current;
      if (listEl && !listEl.contains(e.target as Node)) {
        isManualPausedRef.current = false;
        if (isInViewRef.current) {
          progressTweenRef.current?.resume();
        }
      }
    };
    window.addEventListener('pointerdown', onOutsidePointerDown, {
      passive: true,
    });
    return () =>
      window.removeEventListener('pointerdown', onOutsidePointerDown);
  }, []);

  // Active item 1px progress timeline fill & auto-advance loop
  useEffect(() => {
    if (!timelineReady) return;

    progressTweenRef.current?.kill();
    progressTweenRef.current = null;

    progressRefs.current.forEach((bar, idx) => {
      if (!bar) return;
      if (idx === activeIndex) {
        gsap.set(bar, { scaleX: 0, opacity: 1 });
      } else {
        gsap.set(bar, { scaleX: 0, opacity: 0 });
      }
    });

    const activeBar = progressRefs.current[activeIndex];
    if (!activeBar) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReduced) {
      gsap.set(activeBar, { scaleX: 1, opacity: 1 });
      return;
    }

    const tween = gsap.to(activeBar, {
      scaleX: 1,
      duration: ITEM_DURATION_SEC,
      ease: 'none',
      paused: isManualPausedRef.current || !isInViewRef.current,
      onComplete: () => {
        setActiveIndex((prev) => (prev + 1) % TOTAL);
      },
    });
    progressTweenRef.current = tween;

    return () => {
      tween.kill();
    };
  }, [activeIndex, timelineReady]);

  const handleSelect = useCallback((idx: number) => {
    if (!isRevealedRef.current) return;
    isManualPausedRef.current = true;
    progressTweenRef.current?.pause();
    setActiveIndex(idx);
  }, []);

  const handleListMouseLeave = () => {
    if (!isManualPausedRef.current) return;
    isManualPausedRef.current = false;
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
      aria-label="Spirit Select — Главная и что входит в подписку"
      className="relative z-[1] h-lvh min-h-[560px] w-full overflow-hidden bg-[#050710]"
    >
      <div
        data-transition-stage="features"
        className="features-canvas features-3d-stage relative flex h-full w-full items-center justify-center overflow-hidden"
      >
        {/* Layer 0: Clean Figma geometric diagonal shard vector */}
        <div
          aria-hidden="true"
          className="hero-shard-fade pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
        >
          <div
            ref={shardMotionRef}
            className="relative aspect-[16/9] min-h-full min-w-full shrink-0 will-change-transform"
          >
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

        {/* Layer 1: Start Hero Typography (optically centered) + bottom-anchored CTA & price (Figma 24:36) */}
        <div
          ref={heroGroupRef}
          className={`absolute inset-0 z-10 will-change-transform ${
            heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            className={`flex h-full w-full flex-col items-center justify-center px-5 pb-[11svh] text-center sm:px-6 md:pb-[10svh] ${
              heroReady ? 'visible' : 'invisible'
            }`}
          >
            {/* Horizontal SPIRIT ★ SELECT wordmark */}
            <div
              ref={heroLogoRef}
              className="relative mb-[clamp(24px,3.2svh,30px)] w-[clamp(205px,56vw,280px)] will-change-transform select-none md:mb-[clamp(28px,3.889svh,42px)] md:w-[clamp(240px,20.833vw,400px)]"
              style={{ aspectRatio: '400 / 42' }}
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

            {/* Hero Headline: letter-by-letter optical-blur staircase */}
            <div>
              <h1
                ref={heroHeadlineRef}
                className="hero-headline m-0 whitespace-nowrap"
              >
                <span
                  ref={(el) => {
                    heroLineRefs.current[0] = el;
                  }}
                  className="block"
                >
                  Будь ближе
                </span>
                <span
                  ref={(el) => {
                    heroLineRefs.current[1] = el;
                  }}
                  className="block"
                >
                  к Team Spirit
                </span>
              </h1>
            </div>

            {/* Hero Subtitle */}
            <div className="mt-[clamp(18px,2.6svh,24px)] max-w-[min(720px,90vw)] md:mt-[clamp(20px,2.963svh,32px)]">
              <p
                ref={heroSubtitleRef}
                className="hero-subtitle m-0 text-pretty will-change-transform"
              >
                Подписка для фанатов клуба. Ранний доступ к мерчу, скидка 10%,
                вопросы игрокам и голосования.
              </p>
            </div>
          </div>

          {/* Bottom-anchored Hero Pill CTA & starting price caption */}
          <div
            className={`hero-footer-pos pointer-events-none absolute inset-x-0 flex justify-center px-5 sm:px-6 ${
              heroReady ? 'visible' : 'invisible'
            }`}
          >
            <div
              className={`flex w-full flex-col items-center gap-3.5 sm:max-w-[314px] sm:gap-[20px] ${
                heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <div ref={heroCtaRef} className="w-full will-change-transform">
                <CtaButton
                  onClick={onCtaClick}
                  className="w-full cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
                />
              </div>
              <p
                ref={heroPriceRef}
                className="pricing-copy m-0 text-center text-[#d3ddf8] tabular-nums will-change-transform"
              >
                от 350 ₽ / месяц
              </p>
            </div>
          </div>
        </div>

        {/* Layer 2: Pure Figma Features New 980px list (node 94:564) */}
        <div
          ref={listWrapRef}
          className={`invisible absolute inset-0 z-20 flex items-center justify-center px-5 will-change-transform sm:px-8 ${
            timelineReady ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            ref={listContainerRef}
            onMouseLeave={handleListMouseLeave}
            className="features-new-list flex w-full max-w-[980px] flex-col items-start"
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
                    className="w-full will-change-transform"
                    style={{
                      paddingTop: idx === 0 ? 0 : 'var(--fn-gap)',
                      paddingBottom: 'var(--fn-gap)',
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
                      className="feature-title-btn m-0 block w-fit max-w-full cursor-pointer overflow-visible border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
                    >
                      <span
                        className="features-new-title whitespace-normal sm:whitespace-nowrap"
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
                        <p className="features-new-caption m-0 text-pretty">
                          {feature.descriptionLines.join(' ')}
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
        </div>

        {/* Minimal downward chevron scroll cue */}
        <div
          ref={scrollHintRef}
          aria-hidden="true"
          className="scroll-hint-pos pointer-events-none absolute inset-x-0 z-20 flex justify-center select-none"
        >
          <div
            ref={scrollHintInnerRef}
            className="flex items-center justify-center opacity-0"
          >
            <svg
              width="20"
              height="12"
              viewBox="0 0 20 12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="scroll-hint-chevron block text-white/90"
            >
              <path
                d="M2 2.25L10 9.75L18 2.25"
                stroke="currentColor"
                strokeWidth="1.75"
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
