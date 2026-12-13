import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// Ordered section IDs sharing the unified parallax depth Curtain transition
const SECTION_ORDER = ['features', 'bonuses', 'pricing', 'faq'] as const;

function resetStage(el: HTMLElement | null) {
  if (!el) return;
  gsap.set(el, {
    clearProps: 'transform,opacity,filter,borderRadius',
  });
}

// Unified parallax depth Curtain between every section:
// outgoing section recedes softly in scale & brightness while incoming section glides over with softening rounded top corners.
export function SectionTransitions() {
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    const stages = new Map<string, HTMLElement>();
    document
      .querySelectorAll<HTMLElement>('[data-transition-stage]')
      .forEach((el) => {
        const key = el.dataset.transitionStage;
        if (key) stages.set(key, el);
      });

    const resetAll = () => {
      stages.forEach((el) => resetStage(el));
    };
    resetAll();

    // seamProgress[i] tracks SECTION_ORDER[i] -> SECTION_ORDER[i + 1]
    const seamCount = SECTION_ORDER.length - 1;
    const seamProgress = Array.from({ length: seamCount }, () => 0);
    let isMobile = window.innerWidth < 768;

    const syncViewport = () => {
      isMobile = window.innerWidth < 768;
    };

    const applyOut = (el: HTMLElement | null, p: number) => {
      if (!el) return;
      if (p <= 0.001) {
        resetStage(el);
        return;
      }
      const t = easeInOutCubic(p);
      if (isMobile) {
        gsap.set(el, {
          y: 0,
          scale: 1,
          opacity: lerp(1, 0.15, t),
          filter: 'none',
          borderRadius: '0px',
        });
        return;
      }
      gsap.set(el, {
        y: t * 110,
        scale: lerp(1, 0.91, t),
        opacity: lerp(1, 0.28, t),
        filter: `brightness(${lerp(1, 0.55, t).toFixed(3)})`,
        borderRadius: `${(t * 28).toFixed(1)}px`,
      });
    };

    const applyIn = (el: HTMLElement | null, p: number) => {
      if (!el) return;
      if (p >= 0.999) {
        resetStage(el);
        return;
      }
      const t = easeOutCubic(clamp01(p));
      if (isMobile) {
        gsap.set(el, {
          y: 0,
          scale: 1,
          opacity: lerp(0.5, 1, clamp01(p * 1.5)),
          filter: 'none',
          borderRadius: '0px',
        });
        return;
      }
      const r = lerp(42, 0, t);
      gsap.set(el, {
        y: 0,
        scale: lerp(0.95, 1, t),
        opacity: lerp(0.65, 1, clamp01(p * 1.8)),
        filter: 'none',
        borderRadius: `${r.toFixed(1)}px ${r.toFixed(1)}px 0px 0px`,
      });
    };

    const applyAll = () => {
      SECTION_ORDER.forEach((id, idx) => {
        const stage = stages.get(id) ?? null;
        if (!stage) return;

        const inP = idx > 0 ? seamProgress[idx - 1] : 1;
        const outP = idx < seamCount ? seamProgress[idx] : 0;

        if (outP > 0.001) {
          applyOut(stage, outP);
        } else if (idx > 0) {
          applyIn(stage, inP);
        } else {
          resetStage(stage);
        }
      });
    };

    const triggers: ScrollTrigger[] = [];

    for (let i = 0; i < seamCount; i++) {
      const inId = SECTION_ORDER[i + 1];
      const inSection = document.getElementById(inId);
      if (!inSection) continue;

      const st = ScrollTrigger.create({
        trigger: inSection,
        start: 'top bottom',
        end: 'top top',
        refreshPriority: -20,
        onUpdate: (self) => {
          seamProgress[i] = self.progress;
          applyAll();
        },
        onRefresh: (self) => {
          syncViewport();
          seamProgress[i] = self.progress;
          applyAll();
        },
      });

      seamProgress[i] = st.progress;
      triggers.push(st);
    }

    const onTeleported = () => {
      syncViewport();
      triggers.forEach((st, idx) => {
        seamProgress[idx] = st.progress;
      });
      applyAll();
    };
    window.addEventListener('spirit:teleported', onTeleported);
    window.addEventListener('resize', syncViewport, { passive: true });

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      applyAll();
    });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('spirit:teleported', onTeleported);
      window.removeEventListener('resize', syncViewport);
      triggers.forEach((t) => t.kill());
      resetAll();
    };
  }, []);

  return null;
}
