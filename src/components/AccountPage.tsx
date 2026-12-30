import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ACCOUNT_PERKS,
  ACCOUNT_PROFILE,
  ACCOUNT_SUBSCRIPTION,
  PAYMENT_HISTORY,
} from '../data/account';
import copyIconSvg from '../assets/account/icon-copy.svg';
import visaIconSvg from '../assets/account/icon-visa.svg';
import statusOkIconSvg from '../assets/account/icon-status-ok.svg';
import statusErrorIconSvg from '../assets/account/icon-status-error.svg';
import cardGlowSvg from '../assets/account/card-glow.svg';
import {
  MembershipTierCard,
  type MembershipCardVariant,
} from './MembershipTierCard';
import { APP_MODAL_CATALOG, type AppModalId } from './AppModals';
import { SiteFooter } from './SiteFooter';

export type AccountTabId = 'perks' | 'settings';

const MODAL_GROUPS = ['Основные', 'Подписка', 'Преимущества'] as const;

interface AccountPageProps {
  onLayoutChange?: () => void;
  onOpenModal?: (id: AppModalId) => void;
  subscriptionPaused?: boolean;
}

export function AccountPage({
  onLayoutChange,
  onOpenModal,
  subscriptionPaused = false,
}: AccountPageProps) {
  const tabsScrollerRef = useRef<HTMLDivElement>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const perksTabRef = useRef<HTMLButtonElement>(null);
  const settingsTabRef = useRef<HTMLButtonElement>(null);
  const modalPickerRef = useRef<HTMLDivElement>(null);
  const referralCopyTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<AccountTabId>('perks');
  const [cardTier, setCardTier] = useState<MembershipCardVariant>('member');
  const [modalMenuOpen, setModalMenuOpen] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);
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

  // Notify CustomScrollbar when tab height changes
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      onLayoutChange?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTab, onLayoutChange]);

  // Close floating modals preview popover on outside click or Escape
  useEffect(() => {
    if (!modalMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        modalPickerRef.current &&
        !modalPickerRef.current.contains(e.target as Node)
      ) {
        setModalMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalMenuOpen]);

  useEffect(() => {
    return () => {
      if (referralCopyTimerRef.current !== null) {
        window.clearTimeout(referralCopyTimerRef.current);
      }
    };
  }, []);

  const handlePerkAction = (perkId: string) => {
    if (perkId === 'road-to-tournament') {
      onOpenModal?.('tournament');
    } else if (perkId === 'partner-perks') {
      onOpenModal?.('partner-perks');
    } else if (perkId === 'ask-players') {
      onOpenModal?.('ask-player');
    }
  };

  const handleCopyReferral = () => {
    navigator.clipboard?.writeText(ACCOUNT_PROFILE.referralUrl).catch(() => {});
    setReferralCopied(true);
    if (referralCopyTimerRef.current !== null) {
      window.clearTimeout(referralCopyTimerRef.current);
    }
    referralCopyTimerRef.current = window.setTimeout(() => {
      setReferralCopied(false);
    }, 1800);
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
    <div className="relative flex min-h-lvh w-full flex-col overflow-x-clip bg-[#050710] px-4 pt-[104px] sm:px-5 md:pt-[122px]">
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

              <MembershipTierCard
                variant={cardTier}
                cardNumber={ACCOUNT_PROFILE.founderNumber}
                idleFloat
              />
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
                        onClick={() => handlePerkAction(perk.id)}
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
                  onClick={handleCopyReferral}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-[6px] border-0 bg-transparent p-0 text-[16px] leading-[22px] font-medium tracking-[0.01em] text-[#5d80e4] transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d80e4]/60 sm:text-[18px]"
                >
                  <img
                    src={copyIconSvg}
                    alt=""
                    width={20}
                    height={20}
                    className="block h-[20px] w-[20px] shrink-0"
                  />
                  <span>{referralCopied ? 'Скопировано' : 'Скопировать'}</span>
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
                    onClick={() => onOpenModal?.('change-plan')}
                    className="cursor-pointer border-0 bg-transparent p-0 text-[16px] leading-[22px] font-medium tracking-[0.01em] text-[#d3ddf8] transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 sm:text-[18px]"
                  >
                    Изменить
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] leading-[22px] tracking-[0.01em] sm:text-[18px]">
                  <button
                    type="button"
                    onClick={() => onOpenModal?.('cancel')}
                    className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[#f68888] transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f68888]/60"
                  >
                    Отменить подписку
                  </button>

                  <div className="inline-flex flex-wrap items-center gap-[8px]">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenModal?.(subscriptionPaused ? 'resume' : 'pause')
                      }
                      className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[#d3ddf8] transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
                    >
                      {subscriptionPaused
                        ? 'Возобновить подписку'
                        : 'Взять паузу'}
                    </button>
                    {!subscriptionPaused && (
                      <span className="font-normal text-[#7786ae]">
                        {ACCOUNT_SUBSCRIPTION.pauseRemaining}
                      </span>
                    )}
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

      {/* Floating bottom-right Preview Controls: Modals catalog + Member / Founder switcher */}
      <div
        ref={modalPickerRef}
        className="fixed right-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2 sm:right-6 sm:bottom-6"
      >
        {modalMenuOpen && (
          <div
            role="menu"
            aria-label="Список всех модальных окон"
            className="account-tier-switcher w-[264px] rounded-[20px] border border-[#d3ddf8]/12 p-3"
          >
            <div className="flex max-h-[65svh] flex-col gap-3 overflow-y-auto">
              {MODAL_GROUPS.map((group) => (
                <div key={group} className="flex flex-col gap-1">
                  <span className="px-2.5 text-[11px] leading-[16px] font-semibold tracking-[0.04em] text-[#7786ae] uppercase">
                    {group}
                  </span>
                  {APP_MODAL_CATALOG.filter((m) => m.group === group).map(
                    (item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setModalMenuOpen(false);
                          onOpenModal?.(item.id);
                        }}
                        className="w-full cursor-pointer rounded-[10px] border-0 bg-transparent px-2.5 py-2 text-left text-[14px] leading-[18px] font-medium text-[#d3ddf8] transition-colors duration-150 hover:bg-[#1d2135] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70"
                      >
                        {item.label}
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          {onOpenModal && (
            <button
              type="button"
              aria-expanded={modalMenuOpen}
              aria-haspopup="menu"
              onClick={() => setModalMenuOpen((prev) => !prev)}
              className={`account-tier-switcher cursor-pointer rounded-full border border-[#d3ddf8]/12 px-4 py-2 text-[13px] leading-[18px] font-medium tracking-[0.01em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 ${
                modalMenuOpen
                  ? 'text-white'
                  : 'text-[#d3ddf8] hover:text-white'
              }`}
            >
              Модалки (9)
            </button>
          )}

          <div
            role="group"
            aria-label="Переключатель статуса карты"
            className="account-tier-switcher inline-flex items-center gap-[4px] rounded-full border border-[#d3ddf8]/12 p-[4px]"
          >
            <button
              type="button"
              aria-pressed={!isFounder}
              onClick={() => setCardTier('member')}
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
              onClick={() => setCardTier('founder')}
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
      </div>
    </div>
  );
}
