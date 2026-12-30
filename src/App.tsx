import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { prefersReducedMotion } from './lib/motion';
import { Navbar, type AppView, type NavSectionId } from './components/Navbar';
import { CustomScrollbar } from './components/CustomScrollbar';
import { SectionTransitions } from './components/SectionTransitions';
import { FeaturesSection } from './components/FeaturesSection';
import { BonusesSection } from './components/BonusesSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import type { AppModalId } from './components/AppModals';

const AccountPage = lazy(() =>
  import('./components/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const LoginModal = lazy(() =>
  import('./components/LoginModal').then((m) => ({ default: m.LoginModal }))
);
const AppModals = lazy(() =>
  import('./components/AppModals').then((m) => ({ default: m.AppModals }))
);

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<AppModalId | null>(null);
  const [subscriptionPaused, setSubscriptionPaused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<NavSectionId>('features');
  const pendingLandingTargetRef = useRef<NavSectionId | 'top' | null>(null);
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

  const jumpScrollImmediate = useCallback((targetY: number) => {
    const clampedY = Math.max(0, Math.round(targetY));
    if (lenisRef.current) {
      lenisRef.current.scrollTo(clampedY, { immediate: true, force: true });
    } else {
      window.scrollTo({ top: clampedY, behavior: 'auto' });
    }
    ScrollTrigger.update();
    window.dispatchEvent(new CustomEvent('spirit:teleported'));
  }, []);

  // Instant navigation jump behind a quick 150ms #050710 fade veil (under the Navbar)
  // so skipped intermediate section animations never flash across the screen.
  const teleportToY = useCallback(
    (targetY: number) => {
      const clampedY = Math.max(0, Math.round(targetY));
      if (Math.abs(window.scrollY - clampedY) < 4) return;

      const veil = veilRef.current;

      if (prefersReducedMotion() || !veil) {
        jumpScrollImmediate(clampedY);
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
          jumpScrollImmediate(clampedY);
        },
      })
        .to({}, { duration: 0.04 })
        .to(veil, {
          opacity: 0,
          duration: 0.28,
          ease: 'power2.out',
        });
    },
    [jumpScrollImmediate]
  );

  // Smooth cross-fade view switch between Landing and Account
  const switchView = useCallback(
    (nextView: AppView, landingTarget?: NavSectionId | 'top') => {
      if (nextView === view) {
        if (nextView === 'account') {
          teleportToY(0);
        }
        return;
      }

      const veil = veilRef.current;

      const commitSwitch = () => {
        pendingLandingTargetRef.current =
          nextView === 'landing' ? (landingTarget ?? 'top') : null;
        setView(nextView);
        jumpScrollImmediate(0);
      };

      if (prefersReducedMotion() || !veil) {
        commitSwitch();
        return;
      }

      teleportTlRef.current?.kill();
      const tl = gsap.timeline();
      teleportTlRef.current = tl;

      tl.to(veil, {
        opacity: 1,
        duration: 0.16,
        ease: 'power2.in',
        onComplete: commitSwitch,
      })
        .to({}, { duration: 0.06 })
        .to(veil, {
          opacity: 0,
          duration: 0.3,
          ease: 'power2.out',
        });
    },
    [view, teleportToY, jumpScrollImmediate]
  );

  const resolveSectionDestY = useCallback((sectionId: NavSectionId) => {
    const target = document.getElementById(sectionId);
    if (!target) return 0;
    const triggers = ScrollTrigger.getAll();
    const match = triggers.find((t) => t.trigger === target && t.pin);
    if (match) {
      return sectionId === 'features'
        ? match.start + (match.end - match.start) * 0.96
        : match.start;
    }
    return target.getBoundingClientRect().top + window.scrollY;
  }, []);

  const handleNavigate = useCallback(
    (sectionId: NavSectionId) => {
      if (view !== 'landing') {
        switchView('landing', sectionId);
        return;
      }
      const dest = resolveSectionDestY(sectionId);
      teleportToY(dest);
    },
    [view, switchView, resolveSectionDestY, teleportToY]
  );

  const handleScrollTop = useCallback(() => {
    if (view !== 'landing') {
      switchView('landing', 'top');
      return;
    }
    teleportToY(0);
  }, [view, switchView, teleportToY]);

  const handleOpenAccount = useCallback(() => {
    if (view === 'account') {
      teleportToY(0);
      return;
    }
    setLoginModalOpen(true);
  }, [view, teleportToY]);

  const handleCloseLoginModal = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const handleContinueToAccount = useCallback(() => {
    setLoginModalOpen(false);
    switchView('account');
  }, [switchView]);

  const handleLogout = useCallback(() => {
    setLoginModalOpen(false);
    setActiveModal(null);
    switchView('landing', 'top');
  }, [switchView]);

  const handleSubscribeProceed = useCallback(() => {
    setActiveModal(null);
    if (view !== 'account') {
      switchView('account');
      window.setTimeout(() => {
        setActiveModal('welcome');
      }, 260);
    } else {
      setActiveModal('welcome');
    }
  }, [view, switchView]);

  const handleAccountLayoutChange = useCallback(() => {
    lenisRef.current?.resize();
    window.dispatchEvent(new Event('resize'));
  }, []);

  // Silk-smooth weighted Lenis inertia scrolling on Landing only (native OS scroll inside Account)
  useEffect(() => {
    if (view !== 'landing') return;
    if (prefersReducedMotion()) return;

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
  }, [view]);

  // Sync Lenis & ScrollTrigger whenever view switches (including deferred landing section jumps from Account)
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      lenisRef.current?.resize();
      if (view === 'landing') {
        ScrollTrigger.refresh();
        const pending = pendingLandingTargetRef.current;
        pendingLandingTargetRef.current = null;
        if (pending && pending !== 'top') {
          const dest = resolveSectionDestY(pending);
          jumpScrollImmediate(dest);
        } else {
          jumpScrollImmediate(0);
        }
      } else {
        jumpScrollImmediate(0);
      }
      window.dispatchEvent(new Event('resize'));
    });

    return () => cancelAnimationFrame(raf);
  }, [view, resolveSectionDestY, jumpScrollImmediate]);

  // Track which top-level landing section is currently in view via ScrollTrigger
  useEffect(() => {
    if (view !== 'landing') return;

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
  }, [view]);

  // Single source of truth for pausing Lenis whenever mobile drawer OR any modal is open
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (loginModalOpen || menuOpen || activeModal !== null) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [loginModalOpen, menuOpen, activeModal, view]);

  return (
    <main className="min-h-screen w-full bg-[#050710] text-white">
      {/* Persistent Top Navigation (Landing & Account modes) */}
      <Navbar
        view={view}
        activeSection={activeNav}
        onNavigate={handleNavigate}
        onScrollTop={handleScrollTop}
        onOpenAccount={handleOpenAccount}
        onLogout={handleLogout}
        onMenuOpenChange={setMenuOpen}
      />

      {/* Quick cross-fade veil sitting just under the Navbar during instant anchor jumps & view switches */}
      <div
        ref={veilRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] bg-[#050710] opacity-0"
      />

      {/* Bespoke Spirit Select floating glass scroll rail */}
      <CustomScrollbar lenisRef={lenisRef} />

      {/* Intermediate Login Modal before entering Account (lazy-loaded on demand) */}
      {loginModalOpen && (
        <Suspense fallback={null}>
          <LoginModal
            open={loginModalOpen}
            onClose={handleCloseLoginModal}
            onContinue={handleContinueToAccount}
          />
        </Suspense>
      )}

      {/* All 9 Spirit Select Action & Feature Modals (lazy-loaded on demand) */}
      {activeModal !== null && (
        <Suspense fallback={null}>
          <AppModals
            activeModal={activeModal}
            onClose={() => setActiveModal(null)}
            onSwitchModal={setActiveModal}
            onSubscribeProceed={handleSubscribeProceed}
            onConfirmPause={() => setSubscriptionPaused(true)}
            onConfirmResume={() => setSubscriptionPaused(false)}
          />
        </Suspense>
      )}

      {view === 'account' ? (
        <div key="account-view">
          <Suspense
            fallback={<div className="min-h-lvh w-full bg-[#050710]" />}
          >
            <AccountPage
              onLayoutChange={handleAccountLayoutChange}
              onOpenModal={setActiveModal}
              subscriptionPaused={subscriptionPaused}
            />
          </Suspense>
        </div>
      ) : (
        <div key="landing-view">
          {/* Block 01: Start Hero -> Features New (3D orbital pivot) */}
          <FeaturesSection
            onCtaClick={() => handleNavigate('pricing')}
            onScrollToY={handleScrollToY}
          />

          {/* Block 02: Bonuses — pinned 4-stage liquid glass morph + Chromatic Prism RGB */}
          <BonusesSection onScrollToY={handleScrollToY} />

          {/* Block 03: Pricing + Founder First Wave */}
          <PricingSection
            onSubscribeClick={() => setActiveModal('subscribe')}
          />

          {/* Block 04: FAQ & Footer Links */}
          <FaqSection />

          {/* Curtain section transitions (Features -> Bonuses -> Pricing -> FAQ) */}
          <SectionTransitions />
        </div>
      )}
    </main>
  );
}
