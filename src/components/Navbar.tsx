import { useEffect, useRef, useState } from 'react';

export type NavSectionId = 'features' | 'bonuses' | 'pricing' | 'faq';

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
  activeSection: NavSectionId;
  onNavigate: (sectionId: NavSectionId) => void;
  onScrollTop: () => void;
  onMenuOpenChange?: (open: boolean) => void;
}

export function Navbar({
  activeSection,
  onNavigate,
  onScrollTop,
  onMenuOpenChange,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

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
            <svg
              viewBox="0 0 42 42"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="block h-[36px] w-[36px] md:h-[42px] md:w-[42px]"
            >
              <g>
                <path
                  d="M13.7556 42H34.1196L36.7045 35.1772L13.0803 5.22084L18.0992 21.7135L0.899609 0L13.759 42H13.7556Z"
                  fill="url(#nav_logo_g0)"
                />
                <path
                  d="M13.7556 42H34.1196L36.7045 35.1772L13.0803 5.22084L18.0992 21.7135L0.899609 0L13.759 42H13.7556Z"
                  fill="url(#nav_logo_g1)"
                  fillOpacity="0.6"
                />
                <path
                  d="M13.7556 42H34.1196L36.7045 35.1772L13.0803 5.22084L18.0992 21.7135L0.899609 0L13.759 42H13.7556Z"
                  fill="url(#nav_logo_g2)"
                  fillOpacity="0.85"
                />
                <path
                  d="M13.7556 42H34.1196L36.7045 35.1772L13.0803 5.22084L18.0992 21.7135L0.899609 0L13.759 42H13.7556Z"
                  fill="#4E69C2"
                  fillOpacity="0.14"
                />
              </g>
              <path
                d="M41.0957 21.7134H32.3124L29.5973 13.3916L26.8821 21.7134H18.0988L25.2056 26.8553L22.4904 35.1771L29.5973 30.0352L36.7041 35.1771L33.9889 26.8553L41.0957 21.7134Z"
                fill="white"
              />
              <defs>
                <linearGradient
                  id="nav_logo_g0"
                  x1="13.5933"
                  y1="6.70324"
                  x2="26.3246"
                  y2="41.9954"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#000000" />
                  <stop offset="0.35" stopColor="#131730" />
                  <stop offset="0.65" stopColor="#2F3B6C" />
                  <stop offset="0.9" stopColor="#567DE9" />
                  <stop offset="1" stopColor="#95ADFA" />
                </linearGradient>
                <radialGradient
                  id="nav_logo_g1"
                  cx="0"
                  cy="0"
                  r="1"
                  gradientTransform="matrix(-18.3711 -72.9239 138.154 -34.8436 14.8495 72.1122)"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0.65" stopColor="#2F3B6C" stopOpacity="0" />
                  <stop offset="0.9" stopColor="#567DE9" />
                  <stop offset="1" stopColor="#95ADFA" />
                </radialGradient>
                <radialGradient
                  id="nav_logo_g2"
                  cx="0"
                  cy="0"
                  r="1"
                  gradientTransform="matrix(37.9983 48.6771 -14.9909 11.7156 -1.27103 -5.84847e-06)"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0.65" stopColor="#2F3B6C" stopOpacity="0" />
                  <stop offset="0.9" stopColor="#567DE9" />
                  <stop offset="1" stopColor="#95ADFA" />
                </radialGradient>
              </defs>
            </svg>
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
                </button>
                {idx < NAV_LINKS.length - 1 && (
                  <div className="h-px w-full bg-[#1e2131]" />
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex w-full flex-col items-center gap-4">
          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => handleMobileSelect('pricing')}
            className="hero-cta-pill w-full cursor-pointer whitespace-nowrap"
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
