import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { prefersReducedMotion } from '../lib/motion';
import cardAccentSilhouetteSvg from '../assets/card-accent-silhouette.svg';
import cardSpiritTextSvg from '../assets/card-spirit-text.svg';
import cardSelectTextSvg from '../assets/card-select-text.svg';
import cardLogoIconSvg from '../assets/card-logo-icon.svg';
import founderAccentSilhouetteSvg from '../assets/founder-accent-silhouette.svg';
import founderLogoSvg from '../assets/founder-logo.svg';

gsap.registerPlugin(useGSAP);

export type MembershipCardVariant = 'member' | 'founder';

interface MembershipTierCardProps {
  variant: MembershipCardVariant;
  cardNumber?: string;
  idleFloat?: boolean;
  className?: string;
}

export function MembershipTierCard({
  variant,
  cardNumber,
  idleFloat = false,
  className = '',
}: MembershipTierCardProps) {
  const isFounder = variant === 'founder';

  const cardRef = useRef<HTMLDivElement>(null);
  const accentRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);

  const tiltXToRef = useRef<gsap.QuickToFunc | null>(null);
  const tiltYToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentXToRef = useRef<gsap.QuickToFunc | null>(null);
  const accentYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenXToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenYToRef = useRef<gsap.QuickToFunc | null>(null);
  const sheenAlphaToRef = useRef<gsap.QuickToFunc | null>(null);

  const isPointerOverRef = useRef(false);
  const idleTimeRef = useRef(0);
  const idleBlendRef = useRef(0);
  const prevVariantRef = useRef(variant);

  // Interactive 3D push-away hover + optional subtle passive breathing tilt
  useGSAP(
    () => {
      const cardEl = cardRef.current;
      if (!cardEl) return;

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.set(cardEl, {
          rotationX: 0,
          rotationY: 0,
          transformPerspective: 800,
          transformOrigin: 'center center',
        });

        tiltXToRef.current = gsap.quickTo(cardEl, 'rotationX', {
          duration: 0.36,
          ease: 'power3.out',
        });
        tiltYToRef.current = gsap.quickTo(cardEl, 'rotationY', {
          duration: 0.36,
          ease: 'power3.out',
        });

        if (accentRef.current) {
          accentXToRef.current = gsap.quickTo(accentRef.current, 'x', {
            duration: 0.4,
            ease: 'power3.out',
          });
          accentYToRef.current = gsap.quickTo(accentRef.current, 'y', {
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
          if (!sheenDirty || !sheenRef.current) return;
          sheenDirty = false;
          sheenRef.current.style.setProperty('--sx', `${sheenState.x.toFixed(1)}%`);
          sheenRef.current.style.setProperty('--sy', `${sheenState.y.toFixed(1)}%`);
          sheenRef.current.style.opacity = sheenState.opacity.toFixed(3);
        };
        flushSheen();

        sheenXToRef.current = gsap.quickTo(sheenState, 'x', {
          duration: 0.46,
          ease: 'power3.out',
          onUpdate: markSheenDirty,
        });
        sheenYToRef.current = gsap.quickTo(sheenState, 'y', {
          duration: 0.46,
          ease: 'power3.out',
          onUpdate: markSheenDirty,
        });
        sheenAlphaToRef.current = gsap.quickTo(sheenState, 'opacity', {
          duration: 0.38,
          ease: 'power2.out',
          onUpdate: markSheenDirty,
        });

        const onTick = (_time: number, deltaTime: number) => {
          if (idleFloat) {
            const dt = Math.min(deltaTime, 50) / 1000;
            const shouldIdle = !isPointerOverRef.current;
            const targetBlend = shouldIdle ? 1 : 0;
            idleBlendRef.current +=
              (targetBlend - idleBlendRef.current) * Math.min(1, dt * 3.2);

            if (shouldIdle && idleBlendRef.current > 0.002) {
              idleTimeRef.current += dt;
              const t = idleTimeRef.current;
              const blend = idleBlendRef.current;

              const rx =
                (Math.sin(t * 0.78) * 4.2 + Math.cos(t * 0.36) * 1.4) * blend;
              const ry =
                (Math.cos(t * 0.62) * 5.2 + Math.sin(t * 0.31) * 1.5) * blend;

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
          }

          flushSheen();
        };

        gsap.ticker.add(onTick);

        return () => {
          gsap.ticker.remove(onTick);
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
    { scope: cardRef, dependencies: [idleFloat] }
  );

  // Subtle tactile scale pulse when switching between Member and Founder
  useEffect(() => {
    if (prevVariantRef.current === variant) return;
    prevVariantRef.current = variant;
    if (!cardRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      cardRef.current,
      { scale: 0.97 },
      { scale: 1, duration: 0.38, ease: 'power3.out', overwrite: 'auto' }
    );
  }, [variant]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    isPointerOverRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !tiltXToRef.current) return;
    isPointerOverRef.current = true;
    const el = cardRef.current;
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
    sheenAlphaToRef.current?.(isFounder ? 0.85 : 0.9);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    isPointerOverRef.current = false;
    if (!idleFloat) {
      tiltXToRef.current?.(0);
      tiltYToRef.current?.(0);
      accentXToRef.current?.(0);
      accentYToRef.current?.(0);
      sheenAlphaToRef.current?.(0);
    }
  };

  const ariaLabel = isFounder
    ? cardNumber
      ? `Spirit Select Founder Card #${cardNumber}`
      : 'Spirit Select Founder Card'
    : 'Spirit Select Member Card';

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label={ariaLabel}
      className={`relative z-[1] aspect-[3/2] w-full overflow-hidden rounded-[14px] will-change-transform select-none ${
        isFounder
          ? 'founder-card-surface founder-card-shadow'
          : 'account-member-card'
      } ${className}`}
    >
      {/* Inner geometric Spirit star shard silhouette */}
      <div
        ref={accentRef}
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
          src={isFounder ? founderAccentSilhouetteSvg : cardAccentSilhouetteSvg}
          alt=""
          width={1624}
          height={1537}
          className="block h-full w-full"
        />
      </div>

      {/* Subtle film dither overlay keeps the light ice gradient silky smooth */}
      {isFounder && (
        <div
          aria-hidden="true"
          className="founder-card-grain pointer-events-none absolute inset-0 z-[1]"
        />
      )}

      {/* Moving specular glass sheen */}
      <div
        ref={sheenRef}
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
          isFounder ? 'founder-card-mono' : 'account-member-card-mono'
        }`}
      >
        <span>{isFounder ? 'FOUNDER' : 'MEMBER'}</span>
        {isFounder && cardNumber && (
          <span className="tabular-nums">{cardNumber}</span>
        )}
      </div>

      {/* Crisp unclipped 1px inner border ring */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 rounded-[14px] ring-1 ring-inset ${
          isFounder ? 'ring-[#d7fcff]/30' : 'ring-[#91cfff]/20'
        }`}
      />
    </div>
  );
}
