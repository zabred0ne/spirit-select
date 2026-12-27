import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import closeIconSvg from '../assets/account/icon-close.svg';
import { prefersReducedMotion } from '../lib/motion';
import { useScrollLock } from '../lib/useScrollLock';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onContinue: () => void;
}

const COUNTDOWN_SECONDS = 5;
const COUNTDOWN_DIGITS = [5, 4, 3, 2, 1, 0] as const;
const DIGIT_SLOT_PX = 84;
const RING_RADIUS = 76;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function LoginModal({ open, onClose, onContinue }: LoginModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const ringCircleRef = useRef<SVGCircleElement>(null);
  const reelWrapRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const continueBtnRef = useRef<HTMLButtonElement>(null);
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useScrollLock(open);

  // Bind Escape, trap Tab focus inside dialog, and restore trigger focus on close
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = [closeBtnRef.current, continueBtnRef.current].filter(
          Boolean
        ) as HTMLButtonElement[];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !focusables.includes(document.activeElement as HTMLButtonElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !focusables.includes(document.activeElement as HTMLButtonElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    const focusRaf = requestAnimationFrame(() => {
      continueBtnRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(focusRaf);
      window.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  // Smooth 60/120fps circular countdown (5 -> 1 -> auto-enter Account without external redirect)
  useEffect(() => {
    if (!open) return;

    setSecondsLeft(COUNTDOWN_SECONDS);
    if (ringCircleRef.current) {
      ringCircleRef.current.style.strokeDashoffset = '0';
    }

    const totalMs = COUNTDOWN_SECONDS * 1000;
    const startTime = performance.now();
    let lastWhole = COUNTDOWN_SECONDS;
    let rafId = 0;
    let finished = false;

    const tick = (now: number) => {
      if (finished) return;
      const elapsed = Math.max(0, now - startTime);
      const remaining = Math.max(0, totalMs - elapsed);
      const progress = Math.min(1, elapsed / totalMs);

      if (ringCircleRef.current) {
        const offset = progress * RING_CIRCUMFERENCE;
        ringCircleRef.current.style.strokeDashoffset = offset.toFixed(2);
      }

      const nextWhole = Math.max(0, Math.ceil(remaining / 1000));
      if (nextWhole !== lastWhole) {
        lastWhole = nextWhole;
        setSecondsLeft(nextWhole);
        const reelWrap = reelWrapRef.current;
        if (reelWrap && !prefersReducedMotion()) {
          reelWrap.animate(
            [
              { filter: 'blur(0px)' },
              { filter: 'blur(4.5px)', offset: 0.3 },
              { filter: 'blur(0px)' },
            ],
            { duration: 440, easing: 'ease-out' }
          );
        }
      }

      if (remaining <= 0) {
        finished = true;
        onContinueRef.current();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      aria-describedby="login-modal-desc"
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
    >
      {/* Separate sibling backdrop so opacity never creates a backdrop-root blocking the modal's blur */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="login-modal-backdrop absolute inset-0"
      />

      <div className="login-modal-card login-modal-surface relative z-10 w-full max-w-[573px] rounded-[26px] p-7 sm:rounded-[30px] sm:p-[42px]">
        <div className="login-modal-content flex w-full flex-col items-center gap-[32px]">
        {/* Top-right Close button (exact Figma 130:345) */}
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно авторизации"
          className="absolute top-[22px] right-[22px] flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-1 opacity-50 transition-opacity duration-200 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 sm:top-[24px] sm:right-[24px]"
        >
          <img
            src={closeIconSvg}
            alt=""
            width={24}
            height={24}
            className="block h-[22px] w-[22px] sm:h-[24px] sm:w-[24px]"
          />
        </button>

        {/* Live 156x156 Countdown Ring + TSpirit Work 26 Wide numeral (exact Figma 130:330) */}
        <div
          aria-live="polite"
          className="relative flex h-[136px] w-[136px] shrink-0 items-center justify-center select-none sm:h-[156px] sm:w-[156px]"
        >
          <svg
            viewBox="0 0 156 156"
            width="156"
            height="156"
            fill="none"
            className="block h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="78"
              cy="78"
              r={RING_RADIUS}
              stroke="rgba(211, 221, 248, 0.1)"
              strokeWidth="4"
            />
            <circle
              ref={ringCircleRef}
              cx="78"
              cy="78"
              r={RING_RADIUS}
              stroke="#D3DDF8"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={0}
            />
          </svg>
          <div className="login-digit-viewport pointer-events-none absolute inset-x-0 flex justify-center">
            <div ref={reelWrapRef} className="will-change-[filter]">
              <div
                className="login-digit-reel flex flex-col items-center"
                style={{
                  transform: `translate3d(0, -${
                    (COUNTDOWN_SECONDS - secondsLeft) * DIGIT_SLOT_PX
                  }px, 0)`,
                }}
              >
                {COUNTDOWN_DIGITS.map((digit) => (
                  <div
                    key={digit}
                    aria-hidden={digit !== secondsLeft}
                    className="flex h-[84px] shrink-0 items-center justify-center"
                  >
                    <span className="login-modal-counter-num block text-center">
                      {digit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Title & Description (exact Figma 130:334) */}
        <div className="flex w-full flex-col items-center gap-[10px] text-center">
          <h2 id="login-modal-title" className="login-modal-title m-0 w-full">
            Авторизация через магазин
          </h2>
          <p
            id="login-modal-desc"
            className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[28px]"
          >
            Для входа в аккаунт, вы будете перенаправлены на сайт магазина Team
            Spirit.
          </p>
        </div>

        {/* Primary White-Ice Pill CTA (exact Figma 130:342) */}
        <button
          ref={continueBtnRef}
          type="button"
          onClick={onContinue}
          className="flex w-full cursor-pointer items-center justify-center rounded-[100px] border-0 bg-gradient-to-l from-[#d3ddf8] to-white px-[24px] pt-[15px] pb-[17px] text-[18px] leading-[22px] font-medium tracking-[0.01em] text-[#050710] whitespace-nowrap transition-transform duration-200 hover:brightness-105 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0a0e22]"
        >
          Продолжить
        </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
