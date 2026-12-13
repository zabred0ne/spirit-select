import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { BONUSES } from '../data/bonuses';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

interface MorphClipConfig {
  folder: string;
  count: number;
}

// Seamless chain of all 3 glass morph clips (end frame of clip N matches start frame of clip N+1)
const MORPH_CLIPS: MorphClipConfig[] = [
  { folder: 'perks-to-chat', count: 73 },
  { folder: 'chat-to-praks', count: 73 },
  { folder: 'praks-to-vault', count: 73 },
];

// All 4 Bonuses stages paired 1:1 with the morph clip endpoints (3 clips -> 4 stages)
const ACTIVE_STAGES = BONUSES.map((item, bonusIndex) => ({
  bonusIndex,
  item,
}));

const SEGMENTS = ACTIVE_STAGES.length - 1;

// Build flat deduplicated frame URL list (skipping frame_001 on subsequent clips to avoid duplicate seam frame)
const ALL_FRAME_URLS: string[] = MORPH_CLIPS.flatMap((clip, clipIdx) => {
  const start = clipIdx === 0 ? 1 : 2;
  const urls: string[] = [];
  for (let n = start; n <= clip.count; n++) {
    urls.push(
      `${import.meta.env.BASE_URL}frames/${clip.folder}/frame_${String(n).padStart(3, '0')}.webp?v=3`
    );
  }
  return urls;
});

const TOTAL_FRAMES = ALL_FRAME_URLS.length;

function syncGradientSlices(titleEl: HTMLElement, chars: Element[]) {
  if (!chars.length) return;
  const titleRect = titleEl.getBoundingClientRect();
  if (titleRect.width <= 0) return;

  let maxRight = titleRect.right;
  const offsets = chars.map((ch) => {
    const r = (ch as HTMLElement).getBoundingClientRect();
    if (r.right > maxRight) maxRight = r.right;
    return Math.min(0, -(r.left - titleRect.left));
  });

  const lineWidthPx = `${Math.ceil(maxRight - titleRect.left + 6)}px`;
  chars.forEach((ch, idx) => {
    const el = ch as HTMLElement;
    el.style.setProperty('--line-w', lineWidthPx);
    el.style.setProperty('--char-x', `${offsets[idx].toFixed(2)}px`);
  });
}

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
  const framesRef = useRef<(HTMLImageElement | null)[]>(
    Array.from({ length: TOTAL_FRAMES }, () => null)
  );
  const targetFrameRef = useRef<number>(0);
  const lastDrawnFrameRef = useRef<number>(-1);

  const [activeStage, setActiveStage] = useState(0);
  const [fontsReady, setFontsReady] = useState(false);

  const drawFrame = useCallback((frameIdx: number, force = false) => {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, frameIdx));
    targetFrameRef.current = clamped;
    if (!force && clamped === lastDrawnFrameRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const frames = framesRef.current;
    let resolvedIdx = clamped;
    let img = frames[clamped];

    // On slow mobile connections, fall back to the nearest already-loaded frame instead of freezing
    if (!img || !img.complete || img.naturalWidth === 0) {
      img = null;
      for (let offset = 1; offset <= 12; offset++) {
        const before = clamped - offset;
        if (before >= 0) {
          const cand = frames[before];
          if (cand && cand.complete && cand.naturalWidth > 0) {
            img = cand;
            resolvedIdx = before;
            break;
          }
        }
        const after = clamped + offset;
        if (after < TOTAL_FRAMES) {
          const cand = frames[after];
          if (cand && cand.complete && cand.naturalWidth > 0) {
            img = cand;
            resolvedIdx = after;
            break;
          }
        }
      }
      if (!img || (!force && resolvedIdx === lastDrawnFrameRef.current)) return;
    }

    if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { alpha: true });
    }
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    lastDrawnFrameRef.current = resolvedIdx;
  }, []);

  // Staged frame preloader: fetch the 4 stage keyframes immediately, then stream the remaining 213 frames
  // via a bounded concurrency pool (4 on mobile, 6 on desktop) when scrolling near or after initial idle.
  useEffect(() => {
    let cancelled = false;
    let queueStarted = false;

    const loadFrame = (i: number, onDone?: () => void) => {
      if (cancelled || framesRef.current[i]) {
        onDone?.();
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (cancelled) return;
        framesRef.current[i] = img;
        if (i === targetFrameRef.current) {
          drawFrame(i, true);
        }
        onDone?.();
      };
      img.onerror = () => {
        onDone?.();
      };
      img.src = ALL_FRAME_URLS[i];
    };

    const keyIndices = new Set<number>();
    for (let s = 0; s <= SEGMENTS; s++) {
      keyIndices.add(Math.round((s / SEGMENTS) * (TOTAL_FRAMES - 1)));
    }
    keyIndices.forEach((idx) => loadFrame(idx));

    const remaining: number[] = [];
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!keyIndices.has(i)) remaining.push(i);
    }

    const startRemainingPool = () => {
      if (queueStarted || cancelled) return;
      queueStarted = true;

      let cursor = 0;
      const concurrency = window.innerWidth < 768 ? 4 : 6;
      const pump = () => {
        if (cancelled || cursor >= remaining.length) return;
        const nextIdx = remaining[cursor++];
        loadFrame(nextIdx, pump);
      };
      for (let w = 0; w < concurrency; w++) {
        pump();
      }
    };

    const sectionEl = sectionRef.current;
    let io: IntersectionObserver | null = null;
    if (sectionEl) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            startRemainingPool();
            io?.disconnect();
          }
        },
        { rootMargin: '1800px 0px' }
      );
      io.observe(sectionEl);
    }

    const idleTimer = window.setTimeout(startRemainingPool, 2800);

    return () => {
      cancelled = true;
      io?.disconnect();
      window.clearTimeout(idleTimer);
      ctxRef.current = null;
      framesRef.current.fill(null);
    };
  }, [drawFrame]);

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

        titleEls.forEach((el) => {
          el.classList.remove('bonus-title-fallback');
          const split = SplitText.create(el, {
            type: 'words, chars',
            charsClass: 'bonus-title-char',
            aria: 'auto',
          });
          syncGradientSlices(el, split.chars);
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

        let gradRafId = 0;
        const resyncGradients = () => {
          if (gradRafId) cancelAnimationFrame(gradRafId);
          gradRafId = requestAnimationFrame(() => {
            gradRafId = 0;
            titleEls.forEach((el, i) => {
              syncGradientSlices(el, titleSplits[i].chars);
            });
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
            width={940}
            height={940}
            className="bonus-video-canvas block select-none"
          />
        </div>
      </div>

      {/* Layer 3 (ABOVE video, DEAD CENTER): Chromatic Prism RGB headline morph with Exclusion blend */}
      <div
        className="pointer-events-none absolute inset-0 z-20 flex -translate-y-[12svh] items-center justify-center md:translate-y-0"
        style={{ mixBlendMode: 'exclusion' }}
      >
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
