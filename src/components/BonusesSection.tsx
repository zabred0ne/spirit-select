import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { BONUSES } from '../data/bonuses';
import { FramePackStore, type PackClipSpec } from '../lib/framePackStore';
import {
  applyBatchedSplitKerningAndGradient,
  measureUnsplitGlyphPositions,
  syncBatchedSplitGradients,
} from '../lib/splitKerning';
import { useBrandFontReady } from '../lib/useFontsReady';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

// Seamless chain of all 3 deduplicated SPK1 binary WebP packs (73 + 72 + 72 = 217 unique frames)
const PACK_CLIPS: PackClipSpec[] = [
  { name: 'perks-to-chat', count: 73 },
  { name: 'chat-to-praks', count: 72 },
  { name: 'praks-to-vault', count: 72 },
];

// All 4 Bonuses stages paired 1:1 with the morph clip endpoints (3 clips -> 4 stages)
const ACTIVE_STAGES = BONUSES.map((item, bonusIndex) => ({
  bonusIndex,
  item,
}));

const SEGMENTS = ACTIVE_STAGES.length - 1;
const TOTAL_FRAMES = PACK_CLIPS.reduce((sum, clip) => sum + clip.count, 0);
const KEYFRAME_INDICES = Array.from({ length: SEGMENTS + 1 }, (_, s) =>
  Math.round((s / SEGMENTS) * (TOTAL_FRAMES - 1))
);

interface BonusesSectionProps {
  onScrollToY?: (
    y: number,
    options?: { duration?: number; easing?: (t: number) => number }
  ) => void;
}

export function BonusesSection({ onScrollToY }: BonusesSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const headlineEnterRef = useRef<HTMLDivElement>(null);
  const descEnterRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const titleRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const descRefs = useRef<(HTMLParagraphElement | null)[]>([]);

  const pinTriggerRef = useRef<ScrollTrigger | null>(null);
  const activeStageRef = useRef<number>(0);
  const storeRef = useRef<FramePackStore | null>(null);
  const targetFrameRef = useRef<number>(0);
  const lastDrawnFrameRef = useRef<number>(-1);

  const [isMobileTier] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const canvasSize = isMobileTier ? 600 : 940;

  const [activeStage, setActiveStage] = useState(0);
  const fontsReady = useBrandFontReady();

  const drawFrame = useCallback((frameIdx: number, force = false) => {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, frameIdx));
    targetFrameRef.current = clamped;
    if (!force && clamped === lastDrawnFrameRef.current) return;

    const canvas = canvasRef.current;
    const store = storeRef.current;
    if (!canvas || !store) return;

    const { drawable, resolvedIdx } = store.requestFrame(clamped);
    if (!drawable || (!force && resolvedIdx === lastDrawnFrameRef.current)) {
      return;
    }

    if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { alpha: true });
    }
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(drawable, 0, 0, canvas.width, canvas.height);
    lastDrawnFrameRef.current = resolvedIdx;
  }, []);

  // Binary SPK1 pack loader with off-main-thread createImageBitmap decoding & bounded LRU GPU memory:
  // Fetches 4 tiny keyframes immediately, then streams 3 pack files (mobile 600px ~5.7MB, desktop 940px ~10MB).
  useEffect(() => {
    const store = new FramePackStore({
      baseUrl: import.meta.env.BASE_URL,
      tier: isMobileTier ? 'mobile' : 'desktop',
      clips: PACK_CLIPS,
      keyframeIndices: KEYFRAME_INDICES,
      maxBitmaps: isMobileTier ? 44 : 84,
      decodeConcurrency: isMobileTier ? 2 : 4,
      onFrameReady: (readyIdx) => {
        if (
          readyIdx === targetFrameRef.current ||
          lastDrawnFrameRef.current !== targetFrameRef.current
        ) {
          drawFrame(targetFrameRef.current, true);
        }
      },
    });
    storeRef.current = store;

    // Defer 4 keyframes + 3 binary SPK1 packs (~6-10MB) until the user actually scrolls
    // past Hero, teleports via Navbar, or #bonuses enters the viewport (rootMargin: 0px
    // prevents premature trigger at y=100vh before FeaturesSection's pin-spacer mounts).
    let loadingStarted = false;
    let io: IntersectionObserver | null = null;

    const startLoading = () => {
      if (loadingStarted) return;
      loadingStarted = true;
      io?.disconnect();
      window.removeEventListener('scroll', onScrollTrigger);
      window.removeEventListener('spirit:teleported', onTeleportTrigger);
      store.loadKeyframes();
      store.startPacks();
    };

    const onScrollTrigger = () => {
      if (window.scrollY > 120) {
        startLoading();
      }
    };

    const onTeleportTrigger = () => {
      if (window.scrollY > 120) {
        startLoading();
      }
    };

    if (window.scrollY > 120) {
      startLoading();
    } else {
      window.addEventListener('scroll', onScrollTrigger, { passive: true });
      window.addEventListener('spirit:teleported', onTeleportTrigger);
      const sectionEl = sectionRef.current;
      if (sectionEl) {
        io = new IntersectionObserver(
          (entries) => {
            if (entries[0]?.isIntersecting) {
              startLoading();
            }
          },
          { rootMargin: '0px' }
        );
        io.observe(sectionEl);
      }
    }

    return () => {
      io?.disconnect();
      window.removeEventListener('scroll', onScrollTrigger);
      window.removeEventListener('spirit:teleported', onTeleportTrigger);
      ctxRef.current = null;
      lastDrawnFrameRef.current = -1;
      store.dispose();
      storeRef.current = null;
    };
  }, [drawFrame, isMobileTier]);

  const jumpToStage = useCallback(
    (stageIdx: number) => {
      const st = pinTriggerRef.current;
      if (!st) return;
      const clamped = Math.max(0, Math.min(SEGMENTS, stageIdx));
      const progress = SEGMENTS > 0 ? clamped / SEGMENTS : 0;
      const targetScroll = st.start + (st.end - st.start) * progress;

      const delta = Math.max(1, Math.abs(clamped - activeStageRef.current));
      const duration = delta === 1 ? 1.75 : 1.75 + (delta - 1) * 1.1;

      if (onScrollToY) {
        // Fast-launch ease-out (power ~2.1): instant responsive start (no slow frame-by-frame crawl), smooth landing
        onScrollToY(targetScroll, {
          duration,
          easing: (t) => 1 - Math.pow(1 - t, 2.1),
        });
      } else {
        window.scrollTo({ top: targetScroll, behavior: 'smooth' });
      }
    },
    [onScrollToY]
  );

  useGSAP(
    () => {
      if (!fontsReady || !sectionRef.current) return;

      const titleEls = titleRefs.current.filter(Boolean) as HTMLHeadingElement[];
      const descEls = descRefs.current.filter(Boolean) as HTMLParagraphElement[];
      if (
        titleEls.length !== ACTIVE_STAGES.length ||
        descEls.length !== ACTIVE_STAGES.length
      ) {
        return;
      }

      const mm = gsap.matchMedia();

      // Reduced-motion path: clean crossfade + keyframe jump
      mm.add('(prefers-reduced-motion: reduce)', () => {
        titleEls.forEach((el, i) => {
          el.classList.add('bonus-title-fallback');
          gsap.set(el, { autoAlpha: i === 0 ? 1 : 0 });
        });
        descEls.forEach((el, i) =>
          gsap.set(el, { autoAlpha: i === 0 ? 1 : 0 })
        );
        activeStageRef.current = 0;
        setActiveStage(0);
        drawFrame(0, true);

        let lastStage = 0;
        const syncReducedStage = (progress: number, immediate = false) => {
          const next = Math.max(
            0,
            Math.min(SEGMENTS, Math.round(progress * SEGMENTS))
          );
          if (!immediate && next === lastStage) return;
          lastStage = next;
          activeStageRef.current = next;
          setActiveStage(next);
          const keyFrame = Math.round(
            (next / SEGMENTS) * (TOTAL_FRAMES - 1)
          );
          drawFrame(keyFrame, true);
          titleEls.forEach((el, i) =>
            immediate
              ? gsap.set(el, { autoAlpha: i === next ? 1 : 0 })
              : gsap.to(el, { autoAlpha: i === next ? 1 : 0, duration: 0.22 })
          );
          descEls.forEach((el, i) =>
            immediate
              ? gsap.set(el, { autoAlpha: i === next ? 1 : 0 })
              : gsap.to(el, { autoAlpha: i === next ? 1 : 0, duration: 0.22 })
          );
        };

        const st = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top top',
          end: () =>
            `+=${Math.round(
              window.innerHeight *
                SEGMENTS *
                (window.innerWidth < 768 ? 1.0 : 1.25)
            )}`,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => syncReducedStage(self.progress),
          onRefresh: (self) => syncReducedStage(self.progress, true),
        });
        pinTriggerRef.current = st;

        const onReducedTeleported = () => syncReducedStage(st.progress, true);
        window.addEventListener('spirit:teleported', onReducedTeleported);

        return () => {
          window.removeEventListener('spirit:teleported', onReducedTeleported);
          pinTriggerRef.current = null;
        };
      });

      // Full-motion path: N-stage Chromatic Prism RGB morph locked 1:1 to chained glass morph clips
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const titleSplits: SplitText[] = [];
        const descSplits: SplitText[] = [];

        // Phase 1: Batch all unsplit glyph measurements BEFORE any DOM mutations
        const snapshots = titleEls.map((el) =>
          measureUnsplitGlyphPositions(el)
        );

        // Phase 2: Batch all SplitText DOM mutations across titles & descriptions
        titleEls.forEach((el) => {
          el.classList.remove('bonus-title-fallback');
          const split = SplitText.create(el, {
            type: 'words, chars',
            charsClass: 'bonus-title-char',
            aria: 'auto',
          });
          titleSplits.push(split);
        });

        descEls.forEach((el) => {
          const split = SplitText.create(el, {
            type: 'words',
            wordsClass: 'bonus-desc-word',
            aria: 'auto',
          });
          descSplits.push(split);
        });

        // Phase 3: Single batched layout read -> single batched style write (zero interleaved reflows)
        applyBatchedSplitKerningAndGradient(
          titleEls.map((el, i) => ({
            container: el,
            chars: titleSplits[i].chars,
            snapshot: snapshots[i],
          }))
        );

        let gradRafId = 0;
        const resyncGradients = () => {
          if (gradRafId) cancelAnimationFrame(gradRafId);
          gradRafId = requestAnimationFrame(() => {
            gradRafId = 0;
            syncBatchedSplitGradients(
              titleEls.map((el, i) => ({
                container: el,
                chars: titleSplits[i].chars,
              }))
            );
          });
        };

        const ro = new ResizeObserver(resyncGradients);
        if (sectionRef.current) ro.observe(sectionRef.current);

        const cleanFilter =
          'drop-shadow(0px 0px 0px rgba(90, 235, 255, 0)) drop-shadow(0px 0px 0px rgba(255, 110, 225, 0)) blur(0px)';
        const prismOutFilter =
          'drop-shadow(-7px 0px 2px rgba(90, 235, 255, 0.78)) drop-shadow(7px 0px 2px rgba(255, 110, 225, 0.78)) blur(10px)';
        const prismInFilter =
          'drop-shadow(8px 0px 2px rgba(90, 235, 255, 0.8)) drop-shadow(-8px 0px 2px rgba(255, 110, 225, 0.8)) blur(10px)';

        // Master timeline spans [0 .. SEGMENTS], scrubbed via morphTl.progress(p)
        const morphTl = gsap.timeline({ paused: true });
        morphTl.set({}, {}, 0);
        morphTl.set({}, {}, SEGMENTS);

        // Initial resting states: Stage 0 crisp & visible, all subsequent stages hidden & primed
        titleEls.forEach((el, i) => {
          gsap.set(el, {
            autoAlpha: 1,
            scaleX: i === 0 ? 1 : 1.06,
            scaleY: i === 0 ? 1 : 1.03,
            filter: i === 0 ? cleanFilter : prismInFilter,
          });
          gsap.set(titleSplits[i].chars, {
            opacity: i === 0 ? 1 : 0,
            scale: i === 0 ? 1 : 0.94,
          });
        });

        descEls.forEach((el, i) => {
          gsap.set(el, { autoAlpha: 1 });
          gsap.set(descSplits[i].words, {
            yPercent: i === 0 ? 0 : 24,
            opacity: i === 0 ? 1 : 0,
            filter: i === 0 ? 'blur(0px)' : 'blur(5px)',
          });
        });

        // Chain every segment s -> s+1 cleanly with identical Chromatic Prism choreography
        for (let s = 0; s < SEGMENTS; s++) {
          // Outgoing stage s: compresses inward, splits into cyan/magenta prism, dissolves
          morphTl.to(
            titleEls[s],
            {
              scaleX: 0.92,
              scaleY: 0.96,
              filter: prismOutFilter,
              duration: 0.36,
              ease: 'power2.in',
              immediateRender: false,
            },
            s + 0.12
          );
          morphTl.to(
            titleSplits[s].chars,
            {
              opacity: 0,
              duration: 0.25,
              stagger: { each: 0.009, from: 'edges' },
              ease: 'power2.in',
              immediateRender: false,
            },
            s + 0.14
          );
          morphTl.to(
            descSplits[s].words,
            {
              yPercent: -20,
              opacity: 0,
              filter: 'blur(5px)',
              duration: 0.22,
              stagger: 0.008,
              ease: 'power2.in',
              immediateRender: false,
            },
            s + 0.16
          );

          // Incoming stage s+1: converges from RGB prism halo & crystallizes center-outward
          morphTl.to(
            titleEls[s + 1],
            {
              scaleX: 1,
              scaleY: 1,
              filter: cleanFilter,
              duration: 0.36,
              ease: 'power2.out',
              immediateRender: false,
            },
            s + 0.52
          );
          morphTl.to(
            titleSplits[s + 1].chars,
            {
              opacity: 1,
              scale: 1,
              duration: 0.26,
              stagger: { each: 0.009, from: 'center' },
              ease: 'power2.out',
              immediateRender: false,
            },
            s + 0.52
          );
          morphTl.to(
            descSplits[s + 1].words,
            {
              yPercent: 0,
              opacity: 1,
              filter: 'blur(0px)',
              duration: 0.24,
              stagger: 0.008,
              ease: 'power2.out',
              immediateRender: false,
            },
            s + 0.56
          );
        }

        let lastReportedStage = -1;
        const applyProgress = (rawP: number, forceFrame = false) => {
          const p = Math.max(0, Math.min(1, rawP));
          drawFrame(Math.round(p * (TOTAL_FRAMES - 1)), forceFrame);
          morphTl.progress(p);

          const stage = Math.max(
            0,
            Math.min(SEGMENTS, Math.round(p * SEGMENTS))
          );
          if (stage !== lastReportedStage) {
            lastReportedStage = stage;
            activeStageRef.current = stage;
            setActiveStage(stage);
          }
        };

        const scrubState = { progress: 0 };
        const scrubProgressTo = gsap.quickTo(scrubState, 'progress', {
          duration: 0.14,
          ease: 'power2.out',
          onUpdate: () => applyProgress(scrubState.progress),
        });

        const pinTrigger = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top top',
          end: () =>
            `+=${Math.round(
              window.innerHeight *
                SEGMENTS *
                (window.innerWidth < 768 ? 1.1 : 1.45)
            )}`,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            scrubProgressTo(self.progress);
          },
          onRefresh: (self) => {
            scrubState.progress = self.progress;
            applyProgress(self.progress, true);
          },
        });
        pinTriggerRef.current = pinTrigger;

        scrubState.progress = pinTrigger.progress;
        applyProgress(pinTrigger.progress, true);

        // Primary entrance choreography on dedicated outer wrappers (zero conflict with morphTl scrub!)
        const navItems = navItemRefs.current.filter(
          Boolean
        ) as HTMLButtonElement[];
        const cleanEnterFilter =
          'drop-shadow(0px 0px 0px rgba(90, 235, 255, 0)) drop-shadow(0px 0px 0px rgba(255, 110, 225, 0)) blur(0px)';
        const prismEnterFilter =
          'drop-shadow(9px 0px 2px rgba(90, 235, 255, 0.72)) drop-shadow(-9px 0px 2px rgba(255, 110, 225, 0.72)) blur(12px)';

        let hasEntered = false;
        let entranceTl: gsap.core.Timeline | null = null;

        const setPreEnterState = () => {
          hasEntered = false;
          entranceTl?.kill();
          if (videoWrapRef.current) {
            gsap.set(videoWrapRef.current, {
              opacity: 0,
              scale: 0.86,
              y: 28,
              filter: 'blur(14px)',
            });
          }
          if (headlineEnterRef.current) {
            gsap.set(headlineEnterRef.current, {
              opacity: 0,
              scale: 1.05,
              y: 22,
              filter: prismEnterFilter,
            });
          }
          if (descEnterRef.current) {
            gsap.set(descEnterRef.current, {
              opacity: 0,
              y: 24,
              filter: 'blur(6px)',
            });
          }
          if (navItems.length) {
            gsap.set(navItems, { opacity: 0, y: 18 });
          }
        };

        const playEntrance = (immediate = false) => {
          if (hasEntered && !immediate) return;
          hasEntered = true;
          entranceTl?.kill();

          if (immediate) {
            if (videoWrapRef.current) {
              gsap.set(videoWrapRef.current, {
                opacity: 1,
                scale: 1,
                y: 0,
                clearProps: 'filter,transform',
              });
            }
            if (headlineEnterRef.current) {
              gsap.set(headlineEnterRef.current, {
                opacity: 1,
                scale: 1,
                y: 0,
                clearProps: 'filter,transform',
              });
            }
            if (descEnterRef.current) {
              gsap.set(descEnterRef.current, {
                opacity: 1,
                y: 0,
                clearProps: 'filter,transform',
              });
            }
            if (navItems.length) {
              gsap.set(navItems, {
                y: 0,
                clearProps: 'opacity,transform',
              });
            }
            return;
          }

          entranceTl = gsap.timeline();

          if (videoWrapRef.current) {
            entranceTl.to(
              videoWrapRef.current,
              {
                opacity: 1,
                scale: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.92,
                ease: 'power3.out',
                clearProps: 'filter,transform',
              },
              0.04
            );
          }

          if (headlineEnterRef.current) {
            entranceTl.to(
              headlineEnterRef.current,
              {
                opacity: 1,
                scale: 1,
                y: 0,
                filter: cleanEnterFilter,
                duration: 0.84,
                ease: 'power3.out',
                clearProps: 'filter,transform',
              },
              0.16
            );
          }

          if (navItems.length) {
            entranceTl.to(
              navItems,
              {
                opacity: 1,
                y: 0,
                duration: 0.56,
                stagger: 0.065,
                ease: 'power3.out',
                clearProps: 'opacity,transform',
              },
              0.24
            );
          }

          if (descEnterRef.current) {
            entranceTl.to(
              descEnterRef.current,
              {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.68,
                ease: 'power3.out',
                clearProps: 'filter,transform',
              },
              0.32
            );
          }
        };

        setPreEnterState();

        const onTeleported = () => {
          scrubProgressTo(pinTrigger.progress);
          scrubProgressTo.tween.progress(1);
          scrubState.progress = pinTrigger.progress;
          applyProgress(pinTrigger.progress, true);
          if (pinTrigger.progress > 0.01 && !hasEntered) {
            playEntrance(true);
          }
        };
        window.addEventListener('spirit:teleported', onTeleported);

        const enterTrigger = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top 18%',
          onEnter: () => playEntrance(),
          onEnterBack: () => playEntrance(),
        });

        const resetTrigger = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top 85%',
          onLeaveBack: () => setPreEnterState(),
        });

        const rect = sectionRef.current?.getBoundingClientRect();
        if (pinTrigger.progress > 0.02) {
          playEntrance(true);
        } else if (rect && rect.top <= window.innerHeight * 0.18) {
          playEntrance();
        }

        const refreshRaf = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          cancelAnimationFrame(refreshRaf);
          if (gradRafId) cancelAnimationFrame(gradRafId);
          window.removeEventListener('spirit:teleported', onTeleported);
          ro.disconnect();
          entranceTl?.kill();
          enterTrigger.kill();
          resetTrigger.kill();
          morphTl.kill();
          titleSplits.forEach((s) => s.revert());
          descSplits.forEach((s) => s.revert());
          pinTriggerRef.current = null;
        };
      });

      return () => {
        mm.revert();
      };
    },
    {
      scope: sectionRef,
      dependencies: [fontsReady, drawFrame],
      revertOnUpdate: true,
    }
  );

  const activeBonusIndex = ACTIVE_STAGES[activeStage]?.bonusIndex ?? 0;

  // Keep the active horizontal bottom tab centered on mobile without touching vertical page scroll
  useEffect(() => {
    if (window.innerWidth >= 768) return;
    const nav = navRef.current;
    const activeBtn = navItemRefs.current[activeBonusIndex];
    if (!nav || !activeBtn) return;

    const targetLeft =
      activeBtn.offsetLeft - (nav.clientWidth - activeBtn.offsetWidth) / 2;
    nav.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
  }, [activeBonusIndex]);

  return (
    <section
      ref={sectionRef}
      id="bonuses"
      aria-label="Бонусы Spirit Select"
      className="relative z-[2] h-lvh w-full overflow-hidden bg-transparent"
    >
      <div
        data-transition-stage="bonuses"
        className="relative h-full w-full overflow-hidden bg-[#050710]"
      >
      {/* Layer 1 (UNDER headline): Scroll-scrubbed chained glass morph canvas (217 seamless frames) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 flex -translate-y-[12svh] items-center justify-center md:translate-y-0"
      >
        <div ref={videoWrapRef} className="flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={canvasSize}
            height={canvasSize}
            className="bonus-video-canvas block select-none"
          />
        </div>
      </div>

      {/* Layer 3 (ABOVE video, DEAD CENTER): Chromatic Prism RGB headline morph */}
      <div className="pointer-events-none absolute inset-0 z-20 flex -translate-y-[12svh] items-center justify-center md:translate-y-0">
        <div
          ref={headlineEnterRef}
          className="relative flex h-full w-full items-center justify-center"
        >
          {ACTIVE_STAGES.map(({ item }, stageIdx) => (
            <div
              key={item.id}
              className="bonus-title-stage absolute left-1/2 top-1/2 flex w-[calc(100vw-20px)] -translate-x-1/2 -translate-y-1/2 justify-center md:w-max"
            >
              <h2
                ref={(el) => {
                  titleRefs.current[stageIdx] = el;
                }}
                aria-hidden={stageIdx !== activeStage}
                className="bonus-title bonus-title-fallback m-0 w-full text-center whitespace-normal md:w-fit md:whitespace-nowrap"
              >
                {item.title}
              </h2>
            </div>
          ))}
        </div>
      </div>

      {/* Layer 4a: Bottom-right description (#5D80E4) on desktop; centered portrait caption on mobile */}
      <div
        ref={descEnterRef}
        className="bonus-desc-wrap pointer-events-none absolute z-30"
      >
        {ACTIVE_STAGES.map(({ item }, stageIdx) => (
          <p
            key={`${item.id}-desc`}
            ref={(el) => {
              descRefs.current[stageIdx] = el;
            }}
            aria-hidden={stageIdx !== activeStage}
            className="bonus-desc absolute top-1/2 left-0 m-0 w-full -translate-y-1/2 text-pretty md:top-0 md:translate-y-0"
          >
            {item.descriptionLines.map((line, lineIdx) => (
              <Fragment key={lineIdx}>
                {lineIdx > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        ))}
      </div>

      {/* Layer 4b: Bottom-left bonus index list on desktop; edge-faded horizontal text tabs along bottom edge on mobile */}
      <div className="bonus-nav-shell absolute z-30">
        <nav
          ref={navRef}
          aria-label="Список бонусов"
          className="bonus-nav-wrap"
        >
          {BONUSES.map((bonus, idx) => {
            const isActive = idx === activeBonusIndex;

            return (
              <button
                key={`${bonus.id}-nav`}
                ref={(el) => {
                  navItemRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => jumpToStage(idx)}
                aria-current={isActive ? 'step' : undefined}
                className={`bonus-nav-item shrink-0 cursor-pointer border-0 bg-transparent p-0 text-left whitespace-nowrap transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d80e4]/70 first:ml-auto last:mr-auto md:first:ml-0 md:last:mr-0 ${
                  isActive
                    ? 'text-[#5d80e4]'
                    : 'text-[#d3ddf8] hover:text-white'
                }`}
              >
                {bonus.navLabel}
              </button>
            );
          })}
        </nav>
      </div>
      </div>
    </section>
  );
}
