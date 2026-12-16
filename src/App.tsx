import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Navbar, type NavSectionId } from './components/Navbar';
import { CustomScrollbar } from './components/CustomScrollbar';
import { SectionTransitions } from './components/SectionTransitions';
import { FeaturesSection } from './components/FeaturesSection';
import { BonusesSection } from './components/BonusesSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSectionId>('features');
  const lenisRef = useRef<Lenis | null>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const teleportTlRef = useRef<gsap.core.Timeline | null>(null);

  const handleScrollToY = useCallback(
    (
      y: number,
      options?: {
        duration?: number;
        easing?: (t: number) => number;
        lock?: boolean;
        force?: boolean;
        onComplete?: () => void;
      }
    ) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(y, {
          duration: options?.duration ?? 0.95,
          ...(options?.easing ? { easing: options.easing } : {}),
          ...(options?.lock ? { lock: true } : {}),
          ...(options?.force ? { force: true } : {}),
          ...(options?.onComplete ? { onComplete: options.onComplete } : {}),
        });
      } else {
        window.scrollTo({ top: y, behavior: 'smooth' });
        if (options?.onComplete) {
          window.setTimeout(
            options.onComplete,
            Math.round((options.duration ?? 0.6) * 1000)
          );
        }
      }
    },
    []
  );

  // Instant navigation jump behind a quick 150ms #050710 fade veil (under the Navbar)
  // so skipped intermediate section animations never flash across the screen.
  const teleportToY = useCallback((targetY: number) => {
    const clampedY = Math.max(0, Math.round(targetY));
    if (Math.abs(window.scrollY - clampedY) < 4) return;

    const doInstantJump = () => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(clampedY, { immediate: true, force: true });
      } else {
        window.scrollTo({ top: clampedY, behavior: 'auto' });
      }
      ScrollTrigger.update();
      window.dispatchEvent(new CustomEvent('spirit:teleported'));
    };

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const veil = veilRef.current;

    if (prefersReduced || !veil) {
      doInstantJump();
      return;
    }

    teleportTlRef.current?.kill();
    const tl = gsap.timeline();
    teleportTlRef.current = tl;

    tl.to(veil, {
      opacity: 1,
      duration: 0.15,
      ease: 'power2.in',
      onComplete: () => {
        doInstantJump();
      },
    })
      .to({}, { duration: 0.04 })
      .to(veil, {
        opacity: 0,
        duration: 0.28,
        ease: 'power2.out',
      });
  }, []);

  const handleNavigate = useCallback(
    (sectionId: NavSectionId) => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      const triggers = ScrollTrigger.getAll();
      const match = triggers.find((t) => t.trigger === target && t.pin);
      if (match) {
        // Clicking "что входит в подписку" lands cleanly on the fully expanded card; "бонусы" lands at its start
        const dest =
          sectionId === 'features'
            ? match.start + (match.end - match.start) * 0.96
            : match.start;
        teleportToY(dest);
        return;
      }
      const y = target.getBoundingClientRect().top + window.scrollY;
      teleportToY(y);
    },
    [teleportToY]
  );

  // Silk-smooth weighted Lenis inertia scrolling synced to GSAP's RAF ticker
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      lerp: 0.075,
      wheelMultiplier: 0.92,
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Track which top-level section is currently in view via ScrollTrigger (zero per-frame layout reads).
  // refreshPriority: -10 guarantees these triggers compute AFTER Features & Bonuses pin-spacers exist.
  useEffect(() => {
    const bonusesEl = document.getElementById('bonuses');
    const pricingEl = document.getElementById('pricing');
    const faqEl = document.getElementById('faq');
    const triggers: ScrollTrigger[] = [];

    let bonusesTrigger: ScrollTrigger | null = null;
    let pricingTrigger: ScrollTrigger | null = null;
    let faqTrigger: ScrollTrigger | null = null;

    const syncFromTriggers = () => {
      if (faqTrigger && faqTrigger.progress > 0) {
        setActiveNav('faq');
      } else if (pricingTrigger && pricingTrigger.progress > 0) {
        setActiveNav('pricing');
      } else if (bonusesTrigger && bonusesTrigger.progress > 0) {
        setActiveNav('bonuses');
      } else {
        setActiveNav('features');
      }
    };

    if (bonusesEl) {
      bonusesTrigger = ScrollTrigger.create({
        trigger: bonusesEl,
        start: 'top 30%',
        refreshPriority: -10,
        onEnter: () => setActiveNav('bonuses'),
        onLeaveBack: () => setActiveNav('features'),
        onRefresh: syncFromTriggers,
      });
      triggers.push(bonusesTrigger);
    }

    if (pricingEl) {
      pricingTrigger = ScrollTrigger.create({
        trigger: pricingEl,
        start: 'top 25%',
        refreshPriority: -10,
        onEnter: () => setActiveNav('pricing'),
        onLeaveBack: () => setActiveNav('bonuses'),
        onRefresh: syncFromTriggers,
      });
      triggers.push(pricingTrigger);
    }

    if (faqEl) {
      faqTrigger = ScrollTrigger.create({
        trigger: faqEl,
        start: 'top 35%',
        refreshPriority: -10,
        onEnter: () => setActiveNav('faq'),
        onLeaveBack: () => setActiveNav('pricing'),
        onRefresh: syncFromTriggers,
      });
      triggers.push(faqTrigger);
    }

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, []);

  const handleMenuOpenChange = useCallback((open: boolean) => {
    if (open) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, []);

  return (
    <main className="min-h-screen w-full bg-[#050710] text-white">
      {/* Persistent Top Navigation from Figma */}
      <Navbar
        activeSection={activeNav}
        onNavigate={handleNavigate}
        onScrollTop={() => teleportToY(0)}
        onMenuOpenChange={handleMenuOpenChange}
      />

      {/* Quick cross-fade veil sitting just under the Navbar during instant anchor jumps */}
      <div
        ref={veilRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] bg-[#050710] opacity-0"
      />

      {/* Bespoke Spirit Select floating glass scroll rail */}
      <CustomScrollbar lenisRef={lenisRef} />

      {/* Block 01: Start Hero -> Features New (editorial 800px interactive list) */}
      <FeaturesSection
        onCtaClick={() => handleNavigate('pricing')}
        onScrollToY={handleScrollToY}
      />

      {/* Block 02: Bonuses — pinned 4-stage liquid glass morph + Chromatic Prism RGB */}
      <BonusesSection onScrollToY={handleScrollToY} />

      {/* Block 03: Pricing + Founder First Wave */}
      <PricingSection />

      {/* Block 04: FAQ & Footer Links (seamless mirrored gradient flow from Pricing) */}
      <FaqSection />

      {/* Curtain section transitions (Features -> Bonuses -> Pricing) */}
      <SectionTransitions />
    </main>
  );
}
