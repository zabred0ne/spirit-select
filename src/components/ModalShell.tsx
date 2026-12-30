import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import closeIconSvg from '../assets/account/icon-close.svg';
import { useScrollLock } from '../lib/useScrollLock';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  maxWidthClass?: string;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalShell({
  open,
  onClose,
  titleId,
  maxWidthClass = 'max-w-[700px]',
  children,
}: ModalShellProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useScrollLock(open);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && cardRef.current) {
        const focusables = Array.from(
          cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !cardRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !cardRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    const focusRaf = requestAnimationFrame(() => {
      if (!cardRef.current) return;
      const firstInteractive =
        cardRef.current.querySelector<HTMLElement>(
          'textarea:not([disabled]), input:not([disabled]), [data-modal-autofocus]'
        ) ?? closeBtnRef.current;
      firstInteractive?.focus();
    });

    return () => {
      cancelAnimationFrame(focusRaf);
      window.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto px-4 py-6"
    >
      {/* Separate sibling backdrop so opacity never creates a backdrop-root blocking modal blur */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="app-modal-backdrop fixed inset-0"
      />

      <div
        ref={cardRef}
        className={`app-modal-card app-modal-surface relative z-10 my-auto w-full ${maxWidthClass} rounded-[24px] p-6 sm:rounded-[30px] sm:p-[42px]`}
      >
        <div className="login-modal-content relative flex w-full flex-col items-start gap-6 sm:gap-[32px]">
          {/* Top-right Close button (exact Figma 28px inset, 24x24 icon, 50% -> 100% hover) */}
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="absolute -top-[10px] -right-[10px] flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-1 opacity-50 transition-opacity duration-200 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 sm:-top-[18px] sm:-right-[18px]"
          >
            <img
              src={closeIconSvg}
              alt=""
              width={24}
              height={24}
              className="block h-[22px] w-[22px] sm:h-[24px] sm:w-[24px]"
            />
          </button>

          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
