import selectLogoSvg from '../assets/select-logo.svg';

export type NavSectionId =
  | 'features'
  | 'bonuses'
  | 'pricing'
  | 'founder'
  | 'pause-cancel'
  | 'faq';

interface NavLinkItem {
  id: NavSectionId;
  label: string;
  implemented?: boolean;
}

const NAV_LINKS: NavLinkItem[] = [
  { id: 'features', label: 'что входит в подписку', implemented: true },
  { id: 'bonuses', label: 'бонусы', implemented: true },
  { id: 'pricing', label: 'тарифы' },
  { id: 'founder', label: 'founder' },
  { id: 'pause-cancel', label: 'пауза и отмена' },
  { id: 'faq', label: 'вопросы и ответы' },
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
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[58px] px-5 pt-4">
      <div className="relative flex w-full items-start justify-between">
        {/* Left: exact 42x42 Spirit Select logo */}
        <button
          type="button"
          onClick={onScrollTop}
          aria-label="Spirit Select — наверх"
          className="pointer-events-auto relative shrink-0 cursor-pointer border-0 bg-transparent p-0 transition-transform duration-200 hover:scale-[1.04] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#050710]"
        >
          <img
            src={selectLogoSvg}
            alt="Spirit Select"
            width={42}
            height={42}
            className="block h-[42px] w-[42px]"
          />
        </button>

        {/* Center: 6 navigation links, exact 24px gap & -0.45px tracking */}
        <nav
          aria-label="Основная навигация"
          className="pointer-events-auto absolute left-1/2 top-0 hidden -translate-x-1/2 items-center gap-6 whitespace-nowrap md:flex"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`cursor-pointer border-0 bg-transparent p-0 text-[15px] leading-[20px] font-semibold tracking-[-0.45px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 ${
                  isActive
                    ? 'text-white'
                    : item.implemented
                      ? 'text-[#d3ddf8] hover:text-white'
                      : 'text-[#d3ddf8]/75 hover:text-[#d3ddf8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: exact iridescent gradient CTA */}
        <button
          type="button"
          onClick={() => onNavigate('pricing')}
          className="nav-cta-gradient pointer-events-auto shrink-0 cursor-pointer border-0 bg-transparent p-0 text-right text-[15px] leading-[20px] font-semibold tracking-[-0.45px] whitespace-nowrap transition-opacity duration-200 hover:opacity-85 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
        >
          оформить подписку
        </button>
      </div>
    </header>
  );
}
