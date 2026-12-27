import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  prefersReducedMotion,
} from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

// Ordered section IDs sharing unified transitions:
// - Desktop (>= 768px): parallax depth Curtain
// - Mobile (< 768px): dedicated GPU-composited #050710 dimmer overlay (avoids offscreen FBO flattening of heavy canvas/3D children)
const SECTION_ORDER = ['features', 'bonuses', 'pricing', 'faq'] as const;

function resetStage(el: HTMLElement | null) {
  if (!el) return;
  gsap.set(el, {
    clearProps: 'transform,opacity,filter,borderRadius',
  });
}

export function SectionTransitions() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const stages = new Map<string, HTMLElement>();
    const dimmers = new Map<string, HTMLDivElement>();
    const dimmerTo = new Map<string, gsap.QuickToFunc>();
    const lastAppliedKey = new Map<string, string>();

    document
      .querySelectorAll<HTMLElement>('[data-transition-stage]')
      .forEach((el) => {
        const key = el.dataset.transitionStage;
        if (!key) return;
        stages.set(key, el);

        // Lightweight solid-color overlay promoted to its own compositor layer for buttery 120fps mobile dimming
        const dimmer = document.createElement('div');
        dimmer.setAttribute('aria-hidden', 'true');
        dimmer.style.cssText =
          'position:absolute;inset:0;z-index:45;pointer-events:none;background-color:#050710;opacity:0;will-change:opacity;transform:translateZ(0);';
        el.appendChild(dimmer);
        dimmers.set(key, dimmer);
        dimmerTo.set(
          key,
          gsap.quickTo(dimmer, 'opacity', {
            duration: 0.1,
            ease: 'power2.out',
          })
        );
      });

    const resetAll = () => {
      lastAppliedKey.clear();
      stages.forEach((el) => resetStage(el));
      dimmers.forEach((d) => {
        gsap.set(d, { opacity: 0 });
      });
    };
    resetAll();

    // seamProgress[i] tracks SECTION_ORDER[i] -> SECTION_ORDER[i + 1]
    const seamCount = SECTION_ORDER.length - 1;
    const seamProgress = Array.from({ length: seamCount }, () => 0);
    let isMobile = window.innerWidth < 768;

    const syncViewport = () => {
      const nextMobile = window.innerWidth < 768;
      if (nextMobile !== isMobile) {
        isMobile = nextMobile;
        resetAll();
      }
    };

    const setDimmer = (id: string, value: number, immediate = false) => {
      const q = dimmerTo.get(id);
      if (!q) return;
      q(value);
      if (immediate) {
        q.tween.progress(1);
      }
    };

    const applyDesktopOut = (el: HTMLElement, p: number) => {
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

    const applyDesktopIn = (el: HTMLElement, p: number) => {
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

    const applyAll = (immediate = false) => {
      SECTION_ORDER.forEach((id, idx) => {
        const stage = stages.get(id);
        if (!stage) return;

        const inP = idx > 0 ? seamProgress[idx - 1] : 1;
        const outP = idx < seamCount ? seamProgress[idx] : 0;

        if (isMobile) {
          let dimOpacity = 0;
          if (outP > 0.001) {
            dimOpacity = lerp(0, 0.88, easeInOutCubic(outP));
          } else if (idx > 0 && inP < 0.999) {
            dimOpacity = lerp(0.5, 0, easeOutCubic(clamp01(inP * 1.45)));
          }
          const nextKey = `m:${dimOpacity.toFixed(4)}`;
          if (!immediate && lastAppliedKey.get(id) === nextKey) return;
          lastAppliedKey.set(id, nextKey);
          setDimmer(id, dimOpacity, immediate);
          return;
        }

        const nextKey =
          outP > 0.001
            ? `out:${outP.toFixed(4)}`
            : idx > 0 && inP < 0.999
              ? `in:${inP.toFixed(4)}`
              : 'rest';
        if (!immediate && lastAppliedKey.get(id) === nextKey) return;
        lastAppliedKey.set(id, nextKey);

        if (outP > 0.001) {
          applyDesktopOut(stage, outP);
        } else if (idx > 0) {
          applyDesktopIn(stage, inP);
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
          applyAll(true);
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
      applyAll(true);
    };
    window.addEventListener('spirit:teleported', onTeleported);
    window.addEventListener('resize', syncViewport, { passive: true });

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      applyAll(true);
    });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('spirit:teleported', onTeleported);
      window.removeEventListener('resize', syncViewport);
      triggers.forEach((t) => t.kill());
      dimmers.forEach((d) => {
        gsap.killTweensOf(d);
        d.remove();
      });
      stages.forEach((el) => resetStage(el));
    };
  }, []);

  return null;
}
