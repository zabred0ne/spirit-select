import { useEffect, useState } from 'react';
import selectLogoSvg from '../assets/select-logo.svg';

export type NavSectionId = 'features' | 'bonuses' | 'pricing' | 'faq';

interface NavLinkItem {
  id: NavSectionId;
  label: string;
  implemented?: boolean;
}

const NAV_LINKS: NavLinkItem[] = [
  { id: 'features', label: 'что входит в подписку', implemented: true },
  { id: 'bonuses', label: 'бонусы', implemented: true },
  { id: 'pricing', label: 'стоимость', implemented: true },
  { id: 'faq', label: 'ответы на вопросы', implemented: true },
];

interface NavbarProps {
  activeSection: NavSectionId;
  onNavigate: (sectionId: NavSectionId) => void;
  onScrollTop: () => void;
}

export function Navbar({
  activeSection,
  onNavigate,
  onScrollTop,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Close mobile menu on Escape or when resizing up to desktop
  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false);
    };

    document.documentElement.classList.add('lenis-stopped');
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      document.documentElement.classList.remove('lenis-stopped');
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  const handleMobileSelect = (sectionId: NavSectionId) => {
    setMenuOpen(false);
    onNavigate(sectionId);
  };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[62px] px-4 pt-[max(14px,env(safe-area-inset-top))] md:z-40 md:h-[58px] md:px-5 md:pt-4">
        <div className="relative flex w-full items-center justify-between md:items-start">
          {/* Left: Spirit Select logo (36px mobile, exact 42x42 desktop) */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onScrollTop();
            }}
            aria-label="Spirit Select — наверх"
            className="pointer-events-auto relative shrink-0 cursor-pointer border-0 bg-transparent p-0 transition-transform duration-200 hover:scale-[1.04] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#050710]"
          >
            <img
              src={selectLogoSvg}
              alt="Spirit Select"
              width={42}
              height={42}
              className="block h-[36px] w-[36px] md:h-[42px] md:w-[42px]"
            />
          </button>

          {/* Center: 4 navigation links on tablet/desktop */}
          <nav
            aria-label="Основная навигация"
            className="pointer-events-auto absolute left-1/2 top-0 hidden -translate-x-1/2 items-center gap-4 whitespace-nowrap md:flex lg:gap-6"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`cursor-pointer border-0 bg-transparent p-0 text-[13.5px] leading-[20px] font-semibold tracking-[-0.4px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 lg:text-[15px] lg:tracking-[-0.45px] ${
                    isActive
                      ? 'text-white'
                      : 'text-[#d3ddf8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: iridescent CTA + mobile menu toggle */}
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('pricing');
              }}
              className="nav-cta-gradient shrink-0 cursor-pointer border-0 bg-transparent p-0 text-right text-[14px] leading-[20px] font-semibold tracking-[-0.4px] whitespace-nowrap transition-opacity duration-200 hover:opacity-85 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 md:text-[15px] md:tracking-[-0.45px]"
            >
              оформить подписку
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              className="relative flex h-9 w-9 cursor-pointer flex-col items-center justify-center gap-[5px] rounded-full border border-[#8daaff]/20 bg-[#0a0d1d]/70 p-0 backdrop-blur-md transition-colors hover:border-[#8daaff]/45 md:hidden"
            >
              <span
                className={`block h-[1.5px] w-4 rounded-full bg-[#d3ddf8] transition-transform duration-250 ${
                  menuOpen ? 'translate-y-[3.25px] rotate-45' : ''
                }`}
              />
              <span
                className={`block h-[1.5px] w-4 rounded-full bg-[#d3ddf8] transition-transform duration-250 ${
                  menuOpen ? '-translate-y-[3.25px] -rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Full-bleed frosted obsidian Mobile Navigation Drawer (< 768px) */}
      <div
        id="mobile-nav-drawer"
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-40 flex flex-col justify-between bg-[#050710]/94 px-6 pt-28 pb-[max(32px,env(safe-area-inset-bottom))] backdrop-blur-xl transition-all duration-300 md:hidden ${
          menuOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <nav aria-label="Мобильная навигация" className="flex flex-col gap-1">
          {NAV_LINKS.map((item, idx) => {
            const isActive = activeSection === item.id;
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
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#8daaff]"
                    />
                  )}
                </button>
                {idx < NAV_LINKS.length - 1 && (
                  <div className="h-px w-full bg-[#1e2131]" />
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => handleMobileSelect('pricing')}
            className="hero-cta-pill w-full max-w-[314px] cursor-pointer whitespace-nowrap"
          >
            Оформить подписку
          </button>
          <p className="pricing-copy m-0 text-center text-[#d3ddf8]/85 tabular-nums">
            от 350 ₽ / месяц
          </p>
        </div>
      </div>
    </>
  );
}
