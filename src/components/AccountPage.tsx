import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ACCOUNT_PERKS,
  ACCOUNT_PROFILE,
  ACCOUNT_SUBSCRIPTION,
  PAYMENT_HISTORY,
} from '../data/account';
import cardAccentSilhouetteSvg from '../assets/card-accent-silhouette.svg';
import cardSpiritTextSvg from '../assets/card-spirit-text.svg';
import cardSelectTextSvg from '../assets/card-select-text.svg';
import cardLogoIconSvg from '../assets/card-logo-icon.svg';
import founderAccentSilhouetteSvg from '../assets/founder-accent-silhouette.svg';
import founderLogoSvg from '../assets/founder-logo.svg';
import copyIconSvg from '../assets/account/icon-copy.svg';
import visaIconSvg from '../assets/account/icon-visa.svg';
import statusOkIconSvg from '../assets/account/icon-status-ok.svg';
import statusErrorIconSvg from '../assets/account/icon-status-error.svg';
import cardGlowSvg from '../assets/account/card-glow.svg';
import { SiteFooter } from './SiteFooter';

gsap.registerPlugin(useGSAP);

export type AccountTabId = 'perks' | 'settings';
type AccountCardTier = 'member' | 'founder';

interface AccountPageProps {
  onLayoutChange?: () => void;
}

export function AccountPage({ onLayoutChange }: AccountPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const cardTiltRef = useRef<HTMLDivElement>(null);
  const cardAccentRef = useRef<HTMLDivElement>(null);
  const cardSheenRef = useRef<HTMLDivElement>(null);

  const tiltXToRef = useRef<gsap.QuickToFunc | null>(null);
  const tiltYToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentXToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenXToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenAlphaToRef = useRef<gsap.QuickToFunc | null>(null);
  const isPointerOverCardRef = useRef(false);
  const idleTimeRef = useRef(0);
  const idleBlendRef = useRef(0);

  const tabsScrollerRef = useRef<HTMLDivElement>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const perksTabRef = useRef<HTMLButtonElement>(null);
  const settingsTabRef = useRef<HTMLButtonElement>(null);

  const [activeTab, setActiveTab] = useState<AccountTabId>('perks');
  const [cardTier, setCardTier] = useState<AccountCardTier>('member');
  const isFounder = cardTier === 'founder';
  const [tabsFade, setTabsFade] = useState<'none' | 'right' | 'left' | 'both'>(
    'none'
  );
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const syncTabsFade = useCallback(() => {
    const scroller = tabsScrollerRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 2) {
      setTabsFade('none');
      return;
    }
    const left = scroller.scrollLeft;
    if (left <= 4) setTabsFade('right');
    else if (left >= maxScroll - 4) setTabsFade('left');
    else setTabsFade('both');
  }, []);

  // Measure active tab button so the sliding white-ice pill tracks exact width & offset
  const syncTabPill = useCallback(() => {
    const activeBtn =
      activeTab === 'perks' ? perksTabRef.current : settingsTabRef.current;
    if (!activeBtn) return;
    setPillStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
    syncTabsFade();
  }, [activeTab, syncTabsFade]);

  useLayoutEffect(() => {
    syncTabPill();
  }, [syncTabPill]);

  // Smoothly scroll the tab strip so the newly selected tab is fully visible on narrow mobile viewports
  useEffect(() => {
    const scroller = tabsScrollerRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 2) return;
    scroller.scrollTo({
      left: activeTab === 'perks' ? 0 : maxScroll,
      behavior: 'smooth',
    });
  }, [activeTab]);

  useEffect(() => {
    const scroller = tabsScrollerRef.current;
    const container = tabsContainerRef.current;
    if (!scroller || !container) return;
    const ro = new ResizeObserver(syncTabPill);
    ro.observe(scroller);
    ro.observe(container);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncTabPill);
    }
    return () => ro.disconnect();
  }, [syncTabPill]);

  // Notify Lenis / CustomScrollbar when tab height changes
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      onLayoutChange?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTab, onLayoutChange]);

  // Interactive 3D push-away hover + subtle passive breathing tilt (matches Landing card animation)
  useGSAP(
    () => {
      const tiltHost = cardTiltRef.current;
      if (!tiltHost) return;

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.set(tiltHost, {
          rotationX: 0,
          rotationY: 0,
          transformPerspective: 800,
          transformOrigin: 'center center',
        });

        tiltXToRef.current = gsap.quickTo(tiltHost, 'rotationX', {
          duration: 0.36,
          ease: 'power3.out',
        });
        tiltYToRef.current = gsap.quickTo(tiltHost, 'rotationY', {
          duration: 0.36,
          ease: 'power3.out',
        });

        if (cardAccentRef.current) {
          accentXToRef.current = gsap.quickTo(cardAccentRef.current, 'x', {
            duration: 0.4,
            ease: 'power3.out',
          });
          accentYToRef.current = gsap.quickTo(cardAccentRef.current, 'y', {
            duration: 0.4,
            ease: 'power3.out',
          });
        }

        const sheenState = { x: 50, y: 50, opacity: 0 };
        let sheenDirty = true;
        const markSheenDirty = () => {
          sheenDirty = true;
        };
        const flushSheen = () => {
          if (!sheenDirty || !cardSheenRef.current) return;
          sheenDirty = false;
          cardSheenRef.current.style.setProperty(
            '--sx',
            `${sheenState.x.toFixed(1)}%`
          );
          cardSheenRef.current.style.setProperty(
            '--sy',
            `${sheenState.y.toFixed(1)}%`
          );
          cardSheenRef.current.style.opacity = sheenState.opacity.toFixed(3);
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

        const onIdleTick = (_time: number, deltaTime: number) => {
          const dt = Math.min(deltaTime, 50) / 1000;
          const shouldIdle = !isPointerOverCardRef.current;
          const targetBlend = shouldIdle ? 1 : 0;
          idleBlendRef.current +=
            (targetBlend - idleBlendRef.current) * Math.min(1, dt * 3.2);

          if (shouldIdle && idleBlendRef.current > 0.002) {
            idleTimeRef.current += dt;
            const t = idleTimeRef.current;
            const blend = idleBlendRef.current;

            const rx = (Math.sin(t * 0.78) * 4.2 + Math.cos(t * 0.36) * 1.4) * blend;
            const ry = (Math.cos(t * 0.62) * 5.2 + Math.sin(t * 0.31) * 1.5) * blend;

            tiltXToRef.current?.(rx);
            tiltYToRef.current?.(ry);
            accentXToRef.current?.(-ry * 1.4);
            accentYToRef.current?.(rx * 1.1);

            const sx = 50 + (ry / 6.7) * 28;
            const sy = 50 - (rx / 5.6) * 26;
            sheenXToRef.current?.(sx);
            sheenYToRef.current?.(sy);
            sheenAlphaToRef.current?.(0.45 * blend);
          }

          flushSheen();
        };

        gsap.ticker.add(onIdleTick);

        return () => {
          gsap.ticker.remove(onIdleTick);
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
    { scope: pageRef }
  );

  const handleCardPointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    isPointerOverCardRef.current = true;
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !tiltXToRef.current) return;
    isPointerOverCardRef.current = true;
    const el = cardTiltRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const dx = nx - 0.5;
    const dy = ny - 0.5;

    // Push-away 3D tilt (±8°): hovered corner gently recedes into the screen
    tiltXToRef.current?.(-dy * 16);
    tiltYToRef.current?.(dx * 16);
    accentXToRef.current?.(-dx * 18);
    accentYToRef.current?.(-dy * 14);
    sheenXToRef.current?.(nx * 100);
    sheenYToRef.current?.(ny * 100);
    sheenAlphaToRef.current?.(0.9);
  };

  const handleCardPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    isPointerOverCardRef.current = false;
  };

  const handleSelectCardTier = (nextTier: AccountCardTier) => {
    if (nextTier === cardTier) return;
    setCardTier(nextTier);
    const cardEl = cardTiltRef.current;
    if (
      cardEl &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      gsap.fromTo(
        cardEl,
        { scale: 0.97 },
        { scale: 1, duration: 0.38, ease: 'power3.out', overwrite: 'auto' }
      );
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: AccountTabId = activeTab === 'perks' ? 'settings' : 'perks';
      setActiveTab(next);
      (next === 'perks' ? perksTabRef : settingsTabRef).current?.focus();
    }
  };

  return (
    <div
      ref={pageRef}
      className="relative flex min-h-lvh w-full flex-col overflow-x-clip bg-[#050710] px-4 pt-[104px] sm:px-5 md:pt-[122px]"
    >
      <div className="mx-auto flex w-full max-w-[980px] flex-1 flex-col items-center gap-12 pb-12 md:gap-[64px] md:pb-[64px]">
        {/* Header: Interactive Member Card + Name + Sliding Tabs (exact Figma 128:152 / 128:154) */}
        <section
          aria-label="Профиль участника Spirit Select"
          className="flex w-full max-w-[645px] flex-col items-center gap-8 md:gap-[42px]"
        >
          <div className="flex w-full flex-col items-center gap-6 md:gap-[32px]">
            {/* 416x277 Interactive Dark Member Card + Figma 135:366 Radial Glow */}
            <div className="relative flex w-full max-w-[416px] justify-center">
              {/* Radial ambient glow under the card (exact Figma 135:366: 1180x277 centered behind card) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 z-0 h-full w-[283.65%] -translate-x-1/2 -translate-y-1/2 select-none"
              >
                <img
                  src={cardGlowSvg}
                  alt=""
                  width={1180}
                  height={277}
                  className="block h-full w-full max-w-none"
                />
              </div>

              <div
                ref={cardTiltRef}
                onPointerEnter={handleCardPointerEnter}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                aria-label={
                  isFounder
                    ? `Spirit Select Founder Card #${ACCOUNT_PROFILE.founderNumber}`
                    : 'Spirit Select Member Card'
                }
                className={`relative z-[1] aspect-[3/2] w-full overflow-hidden rounded-[14px] will-change-transform select-none ${
                  isFounder
                    ? 'founder-card-surface founder-card-shadow'
                    : 'account-member-card'
                }`}
              >
                {/* Inner geometric Spirit shard silhouette */}
                <div
                  ref={cardAccentRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-0 will-change-transform"
                  style={{
                    left: '-2.1667%',
                    bottom: '-0.25%',
                    width: '270.6667%',
                    height: '384.25%',
                  }}
                >
                  <img
                    src={
                      isFounder
                        ? founderAccentSilhouetteSvg
                        : cardAccentSilhouetteSvg
                    }
                    alt=""
                    width={1624}
                    height={1537}
                    className="block h-full w-full"
                  />
                </div>

                {/* Subtle film dither overlay on Founder light ice gradient */}
                {isFounder && (
                  <div
                    aria-hidden="true"
                    className="founder-card-grain pointer-events-none absolute inset-0 z-[1]"
                  />
                )}

                {/* Moving specular glass sheen */}
                <div
                  ref={cardSheenRef}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-[2] opacity-0 ${
                    isFounder ? 'founder-card-sheen' : 'card-sheen'
                  }`}
                />

                {/* Top-left SPIRIT ★ SELECT wordmark */}
                {isFounder ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-10"
                    style={{
                      left: '6.8333%',
                      top: '7.75%',
                      width: '27.8333%',
                      height: '18%',
                    }}
                  >
                    <img
                      src={founderLogoSvg}
                      alt=""
                      width={167}
                      height={72}
                      className="block h-full w-full"
                    />
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-10"
                    style={{
                      left: '7%',
                      top: '8%',
                      width: '27.34%',
                      height: '17.88%',
                    }}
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
                )}

                {/* Bottom Geist Mono footer: MEMBER (no number) vs FOUNDER + number */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-[7.17%] bottom-[10.75%] left-[6.83%] z-10 flex items-center justify-between whitespace-nowrap ${
                    isFounder
                      ? 'founder-card-mono'
                      : 'account-member-card-mono'
                  }`}
                >
                  <span>{isFounder ? 'FOUNDER' : 'MEMBER'}</span>
                  {isFounder && (
                    <span className="tabular-nums">
                      {ACCOUNT_PROFILE.founderNumber}
                    </span>
                  )}
                </div>

                {/* Unclipped 1px inner border ring */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-20 rounded-[14px] ring-1 ring-inset ${
                    isFounder ? 'ring-[#d7fcff]/30' : 'ring-[#91cfff]/20'
                  }`}
                />
              </div>
            </div>

            {/* User Name & Club Join Date — elevated above card ambient shadow */}
            <div className="relative z-20 flex w-full flex-col items-center gap-3 text-center md:gap-[16px]">
              <h1 className="account-name-title m-0 w-full text-balance">
                {ACCOUNT_PROFILE.fullName}
              </h1>
              <p className="m-0 w-full text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#7786ae] sm:text-[20px] sm:leading-[24px]">
                {ACCOUNT_PROFILE.memberSince}
              </p>
            </div>
          </div>

          {/* Sliding Tab Switcher: full-size 18px labels, smoothly edge-masked & horizontally scrollable on narrow mobile */}
          <div className="relative z-20 max-w-full overflow-hidden rounded-[54px] bg-[#0f121f] p-[4px]">
            <div
              ref={tabsScrollerRef}
              onScroll={syncTabsFade}
              data-fade={tabsFade}
              className="account-tabs-scroller max-w-full rounded-[50px]"
            >
              <div
                ref={tabsContainerRef}
                role="tablist"
                aria-label="Разделы личного кабинета"
                className="relative inline-flex w-max items-center gap-[2px]"
              >
                {/* Animated sliding active pill */}
                <div
                  aria-hidden="true"
                  className="account-tab-pill pointer-events-none absolute top-0 bottom-0 left-0 rounded-[100px]"
                  style={{
                    width: pillStyle.width ? `${pillStyle.width}px` : undefined,
                    transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                    opacity: pillStyle.width > 0 ? 1 : 0,
                  }}
                />

                <button
                  ref={perksTabRef}
                  id="account-tab-perks"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'perks'}
                  aria-controls="account-panel-perks"
                  tabIndex={activeTab === 'perks' ? 0 : -1}
                  onClick={() => setActiveTab('perks')}
                  onKeyDown={handleTabKeyDown}
                  className={`relative z-10 shrink-0 cursor-pointer rounded-[100px] border-0 bg-transparent px-[24px] pt-[15px] pb-[17px] text-center text-[18px] leading-[22px] font-medium tracking-[0.01em] whitespace-nowrap transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 ${
                    activeTab === 'perks'
                      ? 'text-[#050710]'
                      : 'text-[#d3ddf8] hover:text-white'
                  }`}
                >
                  Мои преимущества
                </button>

                <button
                  ref={settingsTabRef}
                  id="account-tab-settings"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'settings'}
                  aria-controls="account-panel-settings"
                  tabIndex={activeTab === 'settings' ? 0 : -1}
                  onClick={() => setActiveTab('settings')}
                  onKeyDown={handleTabKeyDown}
                  className={`relative z-10 shrink-0 cursor-pointer rounded-[100px] border-0 bg-transparent px-[24px] pt-[15px] pb-[17px] text-center text-[18px] leading-[22px] font-medium tracking-[0.01em] whitespace-nowrap transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 ${
                    activeTab === 'settings'
                      ? 'text-[#050710]'
                      : 'text-[#d3ddf8] hover:text-white'
                  }`}
                >
                  Управление подпиской
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Tab Panel 1: Мои преимущества (Figma 122:98) */}
        {activeTab === 'perks' && (
          <div
            key="perks"
            id="account-panel-perks"
            role="tabpanel"
            aria-labelledby="account-tab-perks"
            className="account-panel-enter flex w-full flex-col items-center gap-12 md:gap-[64px]"
          >
            {/* 3x2 Feature Cards Grid (316px x 3 + 16px x 2 = 980px) */}
            <div className="grid w-full grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
              {ACCOUNT_PERKS.map((perk) => (
                <article
                  key={perk.id}
                  className="flex flex-col items-center justify-between gap-[16px] rounded-[20px] bg-[#0f121f] px-[16px] pt-[20px] pb-[24px]"
                >
                  {/* 186x186 Glass Icon Stage */}
                  <div className="relative flex h-[186px] w-[186px] shrink-0 items-center justify-center select-none">
                    <img
                      src={perk.iconSrc}
                      alt=""
                      width={perk.iconSizePx}
                      height={perk.iconSizePx}
                      style={{
                        width: `${perk.iconSizePx}px`,
                        height: `${perk.iconSizePx}px`,
                      }}
                      className="pointer-events-none block object-contain"
                    />
                  </div>

                  {/* Card Footer: Title + Status + Action Button + Details link */}
                  <div className="flex w-full flex-col items-center gap-[24px]">
                    <div className="flex w-full flex-col items-center gap-[4px] text-center text-[18px] leading-[22px] tracking-[0.01em]">
                      <h2 className="m-0 font-semibold text-[#d3ddf8]">
                        {perk.title}
                      </h2>
                      <p
                        className={`m-0 font-normal ${
                          perk.statusTone === 'active'
                            ? 'text-[#5d80e4]'
                            : 'text-[#7786ae]'
                        }`}
                      >
                        {perk.status}
                      </p>
                    </div>

                    <div className="flex w-full flex-col items-center gap-[20px]">
                      <button
                        type="button"
                        disabled={perk.disabled}
                        className={`flex w-full items-center justify-center rounded-[12px] border-0 px-[24px] pt-[15px] pb-[17px] text-[18px] leading-[22px] tracking-[0.01em] whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 ${
                          perk.disabled
                            ? 'cursor-not-allowed bg-[#151928] font-normal text-[#434d6a]'
                            : 'cursor-pointer bg-[#1d2135] font-medium text-[#d3ddf8] hover:bg-[#252b44] hover:text-white'
                        }`}
                      >
                        {perk.actionLabel}
                      </button>

                      <button
                        type="button"
                        className="cursor-pointer border-0 bg-transparent p-0 text-[18px] leading-[22px] font-medium tracking-[0.01em] text-[#7786ae] transition-colors duration-200 hover:text-[#d3ddf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
                      >
                        Подробнее
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Referral Card (exact Figma 127:58) */}
            <section
              aria-label="Реферальная ссылка"
              className="flex w-full flex-col rounded-[20px] bg-[#0f121f]"
            >
              <div className="flex flex-col items-start gap-[4px] px-5 py-5 text-[16px] leading-[22px] tracking-[0.01em] sm:px-[28px] sm:py-[24px] sm:text-[18px]">
                <h2 className="m-0 font-semibold text-[#d3ddf8]">
                  Моя реферальная ссылка
                </h2>
                <p className="m-0 font-normal text-[#7786ae] text-pretty">
                  Вы получите бонусный вход в «Путь на турнир», а приглашённый
                  бонус при оформлении
                </p>
              </div>

              <div className="h-px w-full bg-[#050710]" aria-hidden="true" />

              <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-5 pb-[22px] sm:px-[28px] sm:pt-[24px] sm:pb-[26px]">
                <span className="break-all text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#d3ddf8] sm:text-[18px]">
                  {ACCOUNT_PROFILE.referralUrl}
                </span>

                <button
                  type="button"
                  className="inline-flex shrink-0 cursor-pointer items-center gap-[6px] border-0 bg-transparent p-0 text-[16px] leading-[22px] font-medium tracking-[0.01em] text-[#5d80e4] transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d80e4]/60 sm:text-[18px]"
                >
                  <img
                    src={copyIconSvg}
                    alt=""
                    width={20}
                    height={20}
                    className="block h-[20px] w-[20px] shrink-0"
                  />
                  <span>Скопировать</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Tab Panel 2: Управление подпиской (Figma 124:486) */}
        {activeTab === 'settings' && (
          <div
            key="settings"
            id="account-panel-settings"
            role="tabpanel"
            aria-labelledby="account-tab-settings"
            className="account-panel-enter flex w-full flex-col gap-[32px]"
          >
            {/* Subscription Settings Card (exact Figma 124:712) */}
            <section
              aria-label="Параметры подписки"
              className="flex w-full flex-col rounded-[20px] bg-[#0f121f]"
            >
              {/* Top Info Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-[28px] sm:py-[24px]">
                <div className="flex flex-col items-start gap-[4px] text-[16px] leading-[22px] tracking-[0.01em] sm:text-[18px]">
                  <h2 className="m-0 font-semibold text-[#d3ddf8]">
                    {ACCOUNT_SUBSCRIPTION.planTitle}
                  </h2>
                  <p className="m-0 font-normal text-[#7786ae]">
                    {ACCOUNT_SUBSCRIPTION.nextCharge}
                  </p>
                </div>

                <p className="m-0 text-[22px] leading-[28px] font-semibold tracking-[-0.03em] text-[#d3ddf8] sm:text-[24px] sm:leading-[32px]">
                  {ACCOUNT_SUBSCRIPTION.priceLabel}
                </p>
              </div>

              <div className="h-px w-full bg-[#050710]" aria-hidden="true" />

              {/* Bottom Payment Method & Subscription Actions Row */}
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 pt-5 pb-[22px] sm:px-[28px] sm:pt-[24px] sm:pb-[26px]">
                <div className="flex flex-wrap items-center gap-5 sm:gap-[24px]">
                  <div className="inline-flex items-center gap-[6px]">
                    <img
                      src={visaIconSvg}
                      alt="Visa"
                      width={30}
                      height={20}
                      className="block h-[20px] w-[30px] shrink-0"
                    />
                    <span className="text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#d3ddf8] sm:text-[18px]">
                      {'•• '}
                      {ACCOUNT_SUBSCRIPTION.cardLast4}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 text-[16px] leading-[22px] font-medium tracking-[0.01em] text-[#d3ddf8] transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 sm:text-[18px]"
                  >
                    Изменить
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] leading-[22px] tracking-[0.01em] sm:text-[18px]">
                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[#f68888] transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f68888]/60"
                  >
                    Отменить подписку
                  </button>

                  <div className="inline-flex flex-wrap items-center gap-[8px]">
                    <button
                      type="button"
                      className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[#d3ddf8] transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
                    >
                      Взять паузу
                    </button>
                    <span className="font-normal text-[#7786ae]">
                      {ACCOUNT_SUBSCRIPTION.pauseRemaining}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Payment History Table (exact Figma 124:633) */}
            <section
              aria-label="История платежей"
              className="flex w-full flex-col gap-[2px]"
            >
              {/* Table Header (hidden on narrow mobile, exact 4-col grid on sm+) */}
              <div className="hidden w-full grid-cols-4 items-center rounded-[12px] bg-[#050710] px-[20px] py-[16px] text-[18px] leading-[22px] font-normal tracking-[0.01em] text-[#7786ae] sm:grid">
                <div className="text-left">Дата</div>
                <div className="text-center">Сумма</div>
                <div className="text-center">Карта</div>
                <div className="text-right">Статус</div>
              </div>

              {PAYMENT_HISTORY.map((row, idx) => {
                const isShaded = idx % 2 === 0;
                const isPaid = row.status === 'paid';

                return (
                  <div
                    key={row.id}
                    className={`w-full rounded-[12px] px-4 py-4 text-[16px] leading-[22px] font-normal tracking-[0.01em] sm:grid sm:grid-cols-4 sm:items-center sm:px-[20px] sm:py-[16px] sm:text-[18px] ${
                      isShaded ? 'bg-[#0f121f]' : 'bg-[#050710]'
                    }`}
                  >
                    {/* Desktop 4-col cells / Mobile stacked 2-row summary */}
                    <div className="flex items-center justify-between sm:contents">
                      <div className="text-left text-[#d3ddf8]">{row.date}</div>
                      <div className="text-right text-[#d3ddf8] sm:text-center">
                        {row.amount}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between sm:contents">
                      <div className="inline-flex items-center justify-start gap-[6px] sm:justify-center">
                        <img
                          src={visaIconSvg}
                          alt="Visa"
                          width={30}
                          height={20}
                          className="block h-[20px] w-[30px] shrink-0"
                        />
                        <span className="text-[#d3ddf8]">
                          {'•• '}
                          {row.cardLast4}
                        </span>
                      </div>

                      <div className="inline-flex items-center justify-end gap-[4px]">
                        <span
                          className={
                            isPaid ? 'text-[#7ce06a]' : 'text-[#f68888]'
                          }
                        >
                          {row.statusLabel}
                        </span>
                        <img
                          src={isPaid ? statusOkIconSvg : statusErrorIconSvg}
                          alt=""
                          width={20}
                          height={20}
                          className="block h-[20px] w-[20px] shrink-0"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}
      </div>

      {/* Same bottom-left legal/contacts footer as Landing (matches Figma 35:995) */}
      <SiteFooter className="relative z-10 w-full pb-[76px] sm:pb-4" />

      {/* Floating bottom-right Member / Founder preview switcher */}
      <div
        role="group"
        aria-label="Переключатель статуса карты"
        className="account-tier-switcher fixed right-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-40 inline-flex items-center gap-[4px] rounded-full border border-[#d3ddf8]/12 p-[4px] sm:right-6 sm:bottom-6"
      >
        <button
          type="button"
          aria-pressed={!isFounder}
          onClick={() => handleSelectCardTier('member')}
          className={`cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] leading-[18px] font-medium tracking-[0.01em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 ${
            !isFounder
              ? 'bg-[#1d2135] text-white'
              : 'bg-transparent text-[#7786ae] hover:text-[#d3ddf8]'
          }`}
        >
          Member
        </button>
        <button
          type="button"
          aria-pressed={isFounder}
          onClick={() => handleSelectCardTier('founder')}
          className={`cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] leading-[18px] font-medium tracking-[0.01em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 ${
            isFounder
              ? 'account-tier-founder-active text-[#050710]'
              : 'bg-transparent text-[#7786ae] hover:text-[#d3ddf8]'
          }`}
        >
          Founder
        </button>
      </div>
    </div>
  );
}
