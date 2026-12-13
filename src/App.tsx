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

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSectionId>('features');
  const lenisRef = useRef<Lenis | null>(null);

  const handleScrollToY = useCallback(
    (
      y: number,
      options?: { duration?: number; easing?: (t: number) => number }
    ) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(y, {
          duration: options?.duration ?? 0.95,
          ...(options?.easing ? { easing: options.easing } : {}),
        });
      } else {
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    },
    []
  );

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
        handleScrollToY(dest, { duration: 1.15 });
        return;
      }
      const y = target.getBoundingClientRect().top + window.scrollY;
      handleScrollToY(y);
    },
    [handleScrollToY]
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
    const triggers: ScrollTrigger[] = [];

    let bonusesTrigger: ScrollTrigger | null = null;
    let pricingTrigger: ScrollTrigger | null = null;

    const syncFromTriggers = () => {
      if (pricingTrigger && pricingTrigger.progress > 0) {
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

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, []);

  return (
    <main className="min-h-screen w-full bg-[#000517] text-white">
      {/* Persistent Top Navigation from Figma */}
      <Navbar
        activeSection={activeNav}
        onNavigate={handleNavigate}
        onScrollTop={() => handleScrollToY(0)}
      />

      {/* Bespoke Spirit Select floating glass scroll rail */}
      <CustomScrollbar lenisRef={lenisRef} />

      {/* Block 01: Start Hero -> Multi-Depth Card Rain -> Expanded Membership Card */}
      <FeaturesSection
        onCtaClick={() => handleNavigate('pricing')}
      />

      {/* Block 02: Bonuses — pinned 4-stage liquid glass morph + Chromatic Prism RGB */}
      <BonusesSection onScrollToY={handleScrollToY} />

      {/* Block 03: Pricing — billing switch, guarantees, and CTA */}
      <PricingSection />

      {/* Live section-seam transition controller + preview switcher */}
      <SectionTransitions />
    </main>
  );
}
