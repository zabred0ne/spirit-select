import { useRef, type ButtonHTMLAttributes } from 'react';

interface CtaButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
}

export function CtaButton({
  label = 'Оформить подписку',
  className = '',
  onPointerMove,
  onPointerLeave,
  ...rest
}: CtaButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (e.pointerType === 'touch') return;
    const el = btnRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const dx = (nx - 0.5) * 2;
    const dy = (ny - 0.5) * 2;

    el.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
    el.style.setProperty('--pull-x', `${(dx * 3.5).toFixed(2)}px`);
    el.style.setProperty('--pull-y', `${(dy * 2.5 - 1.5).toFixed(2)}px`);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    const el = btnRef.current;
    if (!el) return;
    el.style.setProperty('--pull-x', '0px');
    el.style.setProperty('--pull-y', '0px');
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`hero-cta-pill ${className}`}
      {...rest}
    >
      <span aria-hidden="true" className="cta-bg-layer" />
      <span aria-hidden="true" className="cta-rim-layer" />
      <span className="cta-label">{label}</span>
    </button>
  );
}
