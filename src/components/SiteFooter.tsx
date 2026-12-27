import { forwardRef } from 'react';

interface SiteFooterProps {
  className?: string;
}

export const SiteFooter = forwardRef<HTMLElement, SiteFooterProps>(
  function SiteFooter({ className = '' }, ref) {
    return (
      <footer
        ref={ref}
        aria-label="Дополнительная информация"
        className={`flex items-center gap-6 ${className}`}
      >
        <a
          href="#offer"
          onClick={(e) => e.preventDefault()}
          className="text-[15px] leading-[20px] font-semibold tracking-[-0.45px] text-[#d3ddf8] no-underline transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
        >
          Публичная оферта
        </a>
        <a
          href="#contacts"
          onClick={(e) => e.preventDefault()}
          className="text-[15px] leading-[20px] font-semibold tracking-[-0.45px] text-[#d3ddf8] no-underline transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60"
        >
          Контакты
        </a>
      </footer>
    );
  }
);
