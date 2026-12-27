import { useEffect, useRef, useState } from 'react';
import { CtaButton } from './CtaButton';
import selectLogoSvg from '../assets/select-logo.svg';

export type NavSectionId = 'features' | 'bonuses' | 'pricing' | 'faq';
export type AppView = 'landing' | 'account';

interface NavLinkItem {
  id: NavSectionId;
  label: string;
}

const NAV_LINKS: NavLinkItem[] = [
  { id: 'features', label: 'что входит в подписку' },
  { id: 'bonuses', label: 'бонусы' },
  { id: 'pricing', label: 'стоимость' },
  { id: 'faq', label: 'ответы на вопросы' },
];

interface NavbarProps {
  view: AppView;
  activeSection: NavSectionId;
  onNavigate: (sectionId: NavSectionId) => void;
  onScrollTop: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
  onMenuOpenChange?: (open: boolean) => void;
}

export function Navbar({
  view,
  activeSection,
  onNavigate,
  onScrollTop,
  onOpenAccount,
  onLogout,
  onMenuOpenChange,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isAccount = view === 'account';

  // Hard-lock page scroll (iOS Safari + Android Chrome + Lenis + wheel) while mobile drawer is open
  useEffect(() => {
    onMenuOpenChange?.(menuOpen);
    if (!menuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false);
    };
    const preventScroll = (e: Event) => {
      e.preventDefault();
    };

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyTouchAction = body.style.touchAction;

    html.classList.add('lenis-stopped');
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('wheel', preventScroll, { passive: false });

    return () => {
      html.classList.remove('lenis-stopped');
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.touchAction = prevBodyTouchAction;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('wheel', preventScroll);
    };
  }, [menuOpen, onMenuOpenChange]);

  const handleMobileSelect = (sectionId: NavSectionId) => {
    setMenuOpen(false);
    onNavigate(sectionId);
  };

  const handleMagneticMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const dx = (nx - 0.5) * 2;
    const dy = (ny - 0.5) * 2;
    el.style.setProperty('--pull-x', `${(dx * 3.5).toFixed(2)}px`);
    el.style.setProperty('--pull-y', `${(dy * 2.5).toFixed(2)}px`);
  };

  const handleMagneticLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--pull-x', '0px');
    el.style.setProperty('--pull-y', '0px');
  };

  return (
    <>
      <header
        className={`pointer-events-none fixed inset-x-0 top-0 z-50 h-[62px] px-4 pt-[max(14px,env(safe-area-inset-top))] md:z-40 md:h-[58px] md:px-5 md:pt-4 ${
          isAccount
            ? 'bg-gradient-to-b from-[#050710]/95 via-[#050710]/70 to-transparent'
            : ''
        }`}
      >
        <div className="relative flex w-full items-center justify-between md:items-start">
          {/* Left: Spirit Select logo (36px mobile, exact 42x42 desktop) */}
          <button
            type="button"
            onPointerMove={handleMagneticMove}
            onPointerLeave={handleMagneticLeave}
            onClick={() => {
              setMenuOpen(false);
              onScrollTop();
            }}
            aria-label="Spirit Select — на главную"
            className="nav-magnetic pointer-events-auto relative shrink-0 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#050710]"
          >
            <img
              src={selectLogoSvg}
              alt="Spirit Select"
              width={42}
              height={42}
              className="block h-[36px] w-[36px] select-none md:h-[42px] md:w-[42px]"
            />
          </button>

          {/* Center: navigation links on tablet/desktop */}
          <nav
            aria-label="Основная навигация"
            className="pointer-events-auto absolute left-1/2 top-0 hidden -translate-x-1/2 items-center gap-4 whitespace-nowrap md:flex lg:gap-6"
          >
            {NAV_LINKS.map((item) => {
              const isActive = !isAccount && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onPointerMove={handleMagneticMove}
                  onPointerLeave={handleMagneticLeave}
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`nav-magnetic -mx-1.5 -my-1.5 cursor-pointer border-0 bg-transparent px-1.5 py-1.5 text-[13.5px] leading-[20px] font-semibold tracking-[-0.4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 lg:text-[15px] lg:tracking-[-0.45px] ${
                    isActive
                      ? 'text-white'
                      : 'text-[#d3ddf8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            {isAccount && (
              <>
                <span
                  aria-hidden="true"
                  className="h-[16px] w-px shrink-0 bg-[#1e2131]"
                />
                <button
                  type="button"
                  onPointerMove={handleMagneticMove}
                  onPointerLeave={handleMagneticLeave}
                  onClick={() => onOpenAccount()}
                  aria-current="page"
                  className="nav-magnetic -mx-1.5 -my-1.5 cursor-pointer border-0 bg-transparent px-1.5 py-1.5 text-[13.5px] leading-[20px] font-semibold tracking-[-0.4px] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 lg:text-[15px] lg:tracking-[-0.45px]"
                >
                  личный кабинет
                </button>
              </>
            )}
          </nav>

          {/* Right: Trailing actions (Landing: оформить подписку + войти в аккаунт; Account: выйти из аккаунта) + mobile menu toggle */}
          <div className="pointer-events-auto flex items-center gap-3 md:gap-5 lg:gap-[24px]">
            {isAccount ? (
              <button
                type="button"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
                className="nav-magnetic -mx-1.5 -my-1.5 shrink-0 cursor-pointer border-0 bg-transparent px-1.5 py-1.5 text-right text-[14px] leading-[20px] font-semibold tracking-[-0.4px] whitespace-nowrap text-[#d3ddf8] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 md:text-[15px] md:tracking-[-0.45px]"
              >
                выйти из аккаунта
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onPointerMove={handleMagneticMove}
                  onPointerLeave={handleMagneticLeave}
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('pricing');
                  }}
                  className="nav-magnetic nav-cta-gradient -mx-1.5 -my-1.5 shrink-0 cursor-pointer border-0 bg-transparent px-1.5 py-1.5 text-right text-[14px] leading-[20px] font-semibold tracking-[-0.4px] whitespace-nowrap hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 md:text-[15px] md:tracking-[-0.45px]"
                >
                  оформить подписку
                </button>

                <button
                  type="button"
                  onPointerMove={handleMagneticMove}
                  onPointerLeave={handleMagneticLeave}
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAccount();
                  }}
                  className="nav-magnetic -mx-1.5 -my-1.5 hidden shrink-0 cursor-pointer border-0 bg-transparent px-1.5 py-1.5 text-right text-[13.5px] leading-[20px] font-semibold tracking-[-0.4px] whitespace-nowrap text-[#d3ddf8] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 md:inline-flex lg:text-[15px] lg:tracking-[-0.45px]"
                >
                  войти в аккаунт
                </button>
              </>
            )}

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              className="relative flex h-9 w-9 cursor-pointer flex-col items-center justify-center gap-[6px] rounded-full border border-[#8daaff]/20 bg-[#0a0d1d]/70 p-0 backdrop-blur-md transition-colors hover:border-[#8daaff]/45 md:hidden"
            >
              <span
                className={`block h-[2px] w-4 rounded-full bg-[#d3ddf8] transition-transform duration-250 ${
                  menuOpen ? 'translate-y-[4px] rotate-45' : ''
                }`}
              />
              <span
                className={`block h-[2px] w-4 rounded-full bg-[#d3ddf8] transition-transform duration-250 ${
                  menuOpen ? '-translate-y-[4px] -rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Full-bleed frosted obsidian Mobile Navigation Drawer (< 768px) */}
      <div
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Меню навигации"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`fixed inset-0 z-40 flex touch-none overscroll-none flex-col justify-between bg-[#050710]/94 px-6 pt-28 pb-[max(32px,env(safe-area-inset-bottom))] backdrop-blur-xl transition-all duration-300 md:hidden ${
          menuOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <nav aria-label="Мобильная навигация" className="flex flex-col gap-1">
          {NAV_LINKS.map((item) => {
            const isActive = !isAccount && activeSection === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  tabIndex={menuOpen ? 0 : -1}
                  onClick={() => handleMobileSelect(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent py-4 text-left transition-opacity active:opacity-70"
                >
                  <span
                    className={`text-[26px] leading-[32px] font-semibold tracking-[-0.03em] ${
                      isActive ? 'mobile-nav-link' : 'text-[#d3ddf8]/75'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
                <div className="h-px w-full bg-[#1e2131]" />
              </div>
            );
          })}

          <div>
            <button
              type="button"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => {
                setMenuOpen(false);
                if (isAccount) {
                  onLogout();
                } else {
                  onOpenAccount();
                }
              }}
              className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent py-4 text-left transition-opacity active:opacity-70"
            >
              <span
                className={`text-[26px] leading-[32px] font-semibold tracking-[-0.03em] ${
                  isAccount ? 'mobile-nav-link' : 'text-[#d3ddf8]'
                }`}
              >
                {isAccount ? 'выйти из аккаунта' : 'войти в аккаунт'}
              </span>
            </button>
          </div>
        </nav>

        {!isAccount && (
          <div className="flex w-full flex-col items-center gap-4">
            <CtaButton
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => handleMobileSelect('pricing')}
              className="w-full cursor-pointer whitespace-nowrap"
            />
            <p className="pricing-copy m-0 text-center text-[#d3ddf8]/85 tabular-nums">
              от 350 ₽ / месяц
            </p>
          </div>
        )}
      </div>
    </>
  );
}
