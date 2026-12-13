import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const SEAMS: { outId: string; inId: string }[] = [
  { outId: 'features', inId: 'bonuses' },
  { outId: 'bonuses', inId: 'pricing' },
];

function resetStage(el: HTMLElement | null) {
  if (!el) return;
  gsap.set(el, {
    clearProps: 'transform,opacity,filter,borderRadius',
  });
}

// Parallax depth curtain between sections:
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

    const seamProgress = SEAMS.map(() => 0);

    const applyOut = (el: HTMLElement | null, p: number) => {
      if (!el) return;
      if (p <= 0.001) {
        resetStage(el);
        return;
      }
      const t = easeInOutCubic(p);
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
      const p0 = seamProgress[0]; // features -> bonuses
      const p1 = seamProgress[1]; // bonuses -> pricing

      const featuresStage = stages.get('features') ?? null;
      const bonusesStage = stages.get('bonuses') ?? null;
      const pricingStage = stages.get('pricing') ?? null;

      applyOut(featuresStage, p0);

      if (p1 > 0.001) {
        applyOut(bonusesStage, p1);
      } else {
        applyIn(bonusesStage, p0);
      }

      applyIn(pricingStage, p1);
    };

    const triggers: ScrollTrigger[] = [];

    SEAMS.forEach((seam, idx) => {
      const inSection = document.getElementById(seam.inId);
      if (!inSection) return;

      const st = ScrollTrigger.create({
        trigger: inSection,
        start: 'top bottom',
        end: 'top top',
        scrub: 0.18,
        refreshPriority: -20,
        onUpdate: (self) => {
          seamProgress[idx] = self.progress;
          applyAll();
        },
        onRefresh: (self) => {
          seamProgress[idx] = self.progress;
          applyAll();
        },
      });

      seamProgress[idx] = st.progress;
      triggers.push(st);
    });

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      applyAll();
    });

    return () => {
      cancelAnimationFrame(rafId);
      triggers.forEach((t) => t.kill());
      resetAll();
    };
  }, []);

  return null;
}
