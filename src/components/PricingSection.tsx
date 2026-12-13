import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import pricingCheckboxSvg from '../assets/pricing-checkbox.svg';
import cardAccentSilhouetteSvg from '../assets/card-accent-silhouette.svg';
import cardSpiritTextSvg from '../assets/card-spirit-text.svg';
import cardSelectTextSvg from '../assets/card-select-text.svg';
import cardLogoIconSvg from '../assets/card-logo-icon.svg';

gsap.registerPlugin(ScrollTrigger, useGSAP);

type BillingPeriod = 'yearly' | 'monthly';

const PRICING_PERKS = [
  'Подписка продлевается автоматически',
  'Отмена в любое время',
  'Пауза раз в 6 месяцев, максимум 60 дней',
] as const;

const PRICES: Record<
  BillingPeriod,
  { monthlyValue: number; totalLabel?: string }
> = {
  yearly: {
    monthlyValue: 292,
    totalLabel: 'Итого 3 500 ₽ / год',
  },
  monthly: {
    monthlyValue: 350,
  },
};

export function PricingSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const switchWrapRef = useRef<HTMLDivElement>(null);
  const dividerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const priceWrapRef = useRef<HTMLDivElement>(null);
  const priceNumRef = useRef<HTMLSpanElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  // Founder panel & interactive 3D card refs
  const founderPanelRef = useRef<HTMLDivElement>(null);
  const founderCardTiltRef = useRef<HTMLDivElement>(null);
  const founderAccentRef = useRef<HTMLDivElement>(null);
  const founderSheenRef = useRef<HTMLDivElement>(null);
  const founderTiltXToRef = useRef<gsap.QuickToFunc | null>(null);
  const founderTiltYToRef = useRef<gsap.QuickToFunc | null>(null);
  const founderAccentXToRef = useRef<gsap.QuickToFunc | null>(null);
  const founderAccentYToRef = useRef<gsap.QuickToFunc | null>(null);

  const animatedPriceRef = useRef({ value: PRICES.yearly.monthlyValue });
  const hasMountedRef = useRef(false);

  const [billing, setBilling] = useState<BillingPeriod>('yearly');
  const isYearly = billing === 'yearly';

  // Smooth GSAP number roll when toggling between Yearly (292) and Monthly (350)
  useEffect(() => {
    const targetVal = PRICES[billing].monthlyValue;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      animatedPriceRef.current.value = targetVal;
      if (priceNumRef.current) {
        priceNumRef.current.textContent = String(targetVal);
      }
      return;
    }

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReduced) {
      animatedPriceRef.current.value = targetVal;
      if (priceNumRef.current) {
        priceNumRef.current.textContent = String(targetVal);
      }
      return;
    }

    const tween = gsap.to(animatedPriceRef.current, {
      value: targetVal,
      duration: 0.36,
      ease: 'power3.out',
      onUpdate: () => {
        if (priceNumRef.current) {
          priceNumRef.current.textContent = String(
            Math.round(animatedPriceRef.current.value)
          );
        }
      },
    });

    return () => {
      tween.kill();
    };
  }, [billing]);

  // Entrance choreography & subtle 3D push-away hover on the Founder card
  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const dividers = dividerRefs.current.filter(Boolean) as HTMLDivElement[];
      const rows = rowRefs.current.filter(Boolean) as HTMLDivElement[];
      const founderPanel = founderPanelRef.current;
      const founderTilt = founderCardTiltRef.current;
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set(
          [
            titleRef.current,
            switchWrapRef.current,
            ...rows,
            priceWrapRef.current,
            footerRef.current,
            founderPanel,
          ].filter(Boolean),
          { opacity: 1, y: 0, scale: 1, filter: 'none' }
        );
        gsap.set(dividers, { scaleX: 1, opacity: 1 });
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Canonical rotationX / rotationY 3D push-away tilt on the Founder card
        if (founderTilt) {
          gsap.set(founderTilt, {
            rotationX: 0,
            rotationY: 0,
            transformPerspective: 800,
            transformOrigin: 'center center',
          });
          founderTiltXToRef.current = gsap.quickTo(founderTilt, 'rotationX', {
            duration: 0.36,
            ease: 'power3.out',
          });
          founderTiltYToRef.current = gsap.quickTo(founderTilt, 'rotationY', {
            duration: 0.36,
            ease: 'power3.out',
          });
        }
        if (founderAccentRef.current) {
          founderAccentXToRef.current = gsap.quickTo(
            founderAccentRef.current,
            'x',
            { duration: 0.4, ease: 'power3.out' }
          );
          founderAccentYToRef.current = gsap.quickTo(
            founderAccentRef.current,
            'y',
            { duration: 0.4, ease: 'power3.out' }
          );
        }

        let hasEntered = false;
        let enterTl: gsap.core.Timeline | null = null;

        const setPreEnter = () => {
          hasEntered = false;
          enterTl?.kill();
          if (titleRef.current) {
            gsap.set(titleRef.current, {
              opacity: 0,
              y: 34,
              filter: 'blur(10px)',
            });
          }
          if (switchWrapRef.current) {
            gsap.set(switchWrapRef.current, {
              opacity: 0,
              y: 26,
              scale: 0.96,
              filter: 'blur(8px)',
            });
          }
          gsap.set(rows, { opacity: 0, y: 22, filter: 'blur(6px)' });
          gsap.set(dividers, {
            scaleX: 0,
            opacity: 0,
            transformOrigin: 'center center',
          });
          if (priceWrapRef.current) {
            gsap.set(priceWrapRef.current, {
              opacity: 0,
              y: 24,
              filter: 'blur(8px)',
            });
          }
          if (footerRef.current) {
            gsap.set(footerRef.current, {
              opacity: 0,
              y: 28,
              scale: 0.97,
              filter: 'blur(8px)',
            });
          }
          if (founderPanel) {
            gsap.set(founderPanel, {
              opacity: 0,
              y: 34,
              scale: 0.96,
              filter: 'blur(10px)',
            });
          }
        };

        const playEnter = () => {
          if (hasEntered) return;
          hasEntered = true;
          enterTl?.kill();

          enterTl = gsap.timeline();

          if (titleRef.current) {
            enterTl.to(
              titleRef.current,
              {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.78,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0
            );
          }

          if (switchWrapRef.current) {
            enterTl.to(
              switchWrapRef.current,
              {
                opacity: 1,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
                duration: 0.68,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0.1
            );
          }

          if (dividers.length) {
            enterTl.to(
              dividers,
              {
                scaleX: 1,
                opacity: 1,
                duration: 0.72,
                stagger: 0.07,
                ease: 'power3.out',
              },
              0.18
            );
          }

          if (rows.length) {
            enterTl.to(
              rows,
              {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.62,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0.24
            );
          }

          if (founderPanel) {
            enterTl.to(
              founderPanel,
              {
                opacity: 1,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
                duration: 0.84,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0.26
            );
          }

          if (priceWrapRef.current) {
            enterTl.to(
              priceWrapRef.current,
              {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.68,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0.44
            );
          }

          if (footerRef.current) {
            enterTl.to(
              footerRef.current,
              {
                opacity: 1,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
                duration: 0.72,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0.54
            );
          }
        };

        setPreEnter();

        const enterTrigger = ScrollTrigger.create({
          trigger: section,
          start: 'top 25%',
          refreshPriority: -10,
          onEnter: playEnter,
          onEnterBack: playEnter,
          onRefresh: (self) => {
            if (window.scrollY > 0 && self.progress > 0) {
              playEnter();
            }
          },
        });

        const resetTrigger = ScrollTrigger.create({
          trigger: section,
          start: 'top 88%',
          refreshPriority: -10,
          onLeaveBack: setPreEnter,
        });

        return () => {
          enterTl?.kill();
          enterTrigger.kill();
          resetTrigger.kill();
          founderTiltXToRef.current = null;
          founderTiltYToRef.current = null;
          founderAccentXToRef.current = null;
          founderAccentYToRef.current = null;
        };
      });

      return () => {
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  const toggleBilling = () => {
    setBilling((prev) => (prev === 'yearly' ? 'monthly' : 'yearly'));
  };

  const handleFounderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !founderTiltXToRef.current) return;
    const el = founderCardTiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const dx = nx - 0.5;
    const dy = ny - 0.5;

    // Push-away 3D tilt (±8°): hovered corner gently recedes into the screen
    founderTiltXToRef.current?.(-dy * 16);
    founderTiltYToRef.current?.(dx * 16);
    founderAccentXToRef.current?.(-dx * 18);
    founderAccentYToRef.current?.(-dy * 14);

    if (founderSheenRef.current) {
      founderSheenRef.current.style.setProperty('--sx', `${(nx * 100).toFixed(1)}%`);
      founderSheenRef.current.style.setProperty('--sy', `${(ny * 100).toFixed(1)}%`);
      founderSheenRef.current.style.opacity = '0.85';
    }
  };

  const handleFounderPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    founderTiltXToRef.current?.(0);
    founderTiltYToRef.current?.(0);
    founderAccentXToRef.current?.(0);
    founderAccentYToRef.current?.(0);
    if (founderSheenRef.current) {
      founderSheenRef.current.style.opacity = '0';
    }
  };

  return (
    <section
      ref={sectionRef}
      id="pricing"
      aria-label="Тарифный план и Founder Spirit Select"
      className="relative z-[3] flex min-h-lvh w-full overflow-hidden bg-transparent"
    >
      <div
        data-transition-stage="pricing"
        className="features-canvas relative flex min-h-lvh w-full items-center justify-center overflow-hidden px-4 pt-24 pb-16 sm:px-5 sm:py-24"
      >
        {/* Two-column Figma Pricing + Founder composition (600px + 56px gap + 500px = 1156px) */}
        <div className="relative z-10 flex w-full max-w-[1156px] flex-col items-center justify-center gap-10 sm:gap-12 lg:flex-row lg:gap-[56px]">
          {/* Left Column: Pricing Plan & CTA (node 33:718, 600px) */}
          <div className="flex w-full max-w-[600px] flex-col items-center gap-10 sm:gap-14 lg:gap-[72px]">
            {/* List & Pricing Block (node 24:465) */}
            <div className="flex w-full flex-col items-center gap-5 sm:gap-[24px]">
              <h2 ref={titleRef} className="pricing-title m-0 text-center">
                Тарифный план
              </h2>

              {/* Billing Period Switch (node 24:618): На год <-> На месяц */}
              <div
                ref={switchWrapRef}
                className="flex items-center gap-3.5 sm:gap-[16px] select-none"
              >
                <button
                  type="button"
                  onClick={() => setBilling('yearly')}
                  aria-pressed={isYearly}
                  className={`pricing-copy cursor-pointer border-0 bg-transparent p-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 ${
                    isYearly
                      ? 'text-white'
                      : 'text-[#d3ddf8]/65 hover:text-[#d3ddf8]'
                  }`}
                >
                  На год
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={!isYearly}
                  aria-label="Переключить период оплаты: на год или на месяц"
                  onClick={toggleBilling}
                  className="pricing-switch-track relative flex h-[32px] w-[64px] shrink-0 cursor-pointer items-center rounded-[32px] border-0 bg-[#242d54] p-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
                >
                  <span
                    aria-hidden="true"
                    className="pricing-switch-thumb block h-[26px] w-[34px] rounded-[34px]"
                    data-period={billing}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setBilling('monthly')}
                  aria-pressed={!isYearly}
                  className={`pricing-copy cursor-pointer border-0 bg-transparent p-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/60 ${
                    !isYearly
                      ? 'text-white'
                      : 'text-[#d3ddf8]/65 hover:text-[#d3ddf8]'
                  }`}
                >
                  На месяц
                </button>
              </div>

              {/* First center-lit hairline divider */}
              <div
                ref={(el) => {
                  dividerRefs.current[0] = el;
                }}
                aria-hidden="true"
                className="pricing-divider"
              />

              {/* 3 Perk Rows with exact 22x22 checkbox & center-lit dividers */}
              {PRICING_PERKS.map((perk, idx) => (
                <div key={perk} className="contents">
                  <div
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    className="flex w-full items-start justify-start gap-[12px] text-left sm:items-center sm:justify-center sm:text-center"
                  >
                    <img
                      src={pricingCheckboxSvg}
                      alt=""
                      width={22}
                      height={22}
                      className="mt-[1px] block h-[22px] w-[22px] shrink-0 select-none sm:mt-0"
                    />
                    <p className="pricing-copy m-0 text-[#d3ddf8]">{perk}</p>
                  </div>

                  <div
                    ref={(el) => {
                      dividerRefs.current[idx + 1] = el;
                    }}
                    aria-hidden="true"
                    className="pricing-divider"
                  />
                </div>
              ))}

              {/* Price Row (node 24:466): 350 (struck-through when yearly) + 292 / 350 ₽ / месяц */}
              <div
                ref={priceWrapRef}
                className="flex items-baseline justify-center whitespace-nowrap tabular-nums"
              >
                <span
                  className="pricing-old-price-slot"
                  data-visible={isYearly ? 'true' : 'false'}
                  aria-hidden={!isYearly}
                >
                  <span className="pricing-old-price">350</span>
                </span>
                <span className="pricing-current-price">
                  <span ref={priceNumRef}>{PRICES.yearly.monthlyValue}</span>
                  {' ₽ / месяц'}
                </span>
              </div>
            </div>

            {/* Footer CTA & Total Caption (node 33:717) */}
            <div
              ref={footerRef}
              className="flex w-full flex-col items-center gap-4 sm:max-w-[314px] sm:gap-[20px]"
            >
              <button
                type="button"
                className="hero-cta-pill w-full cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#131730]"
              >
                Оформить подписку
              </button>

              <p
                aria-hidden={!isYearly}
                data-visible={isYearly ? 'true' : 'false'}
                className="pricing-copy pricing-total-caption m-0 w-full text-center text-[#d3ddf8] tabular-nums"
              >
                {PRICES.yearly.totalLabel}
              </p>
            </div>
          </div>

          {/* Right Column: Founder First Wave Card (exact Figma 35:727: 500x594, rounded 30px, p 42px) */}
          <div
            ref={founderPanelRef}
            id="founder"
            className="founder-panel flex w-full max-w-[500px] shrink-0 flex-col items-center justify-between gap-6 rounded-[24px] p-6 sm:gap-8 sm:rounded-[30px] sm:p-[42px] lg:h-[594px]"
          >
            {/* Live Vector + Dithered Horizontal Founder Card (exact Figma 35:740: zero banding, unclipped 1px rim) */}
            <div
              ref={founderCardTiltRef}
              onPointerMove={handleFounderPointerMove}
              onPointerLeave={handleFounderPointerLeave}
              aria-label="Spirit Select Founder Card #7355"
              className="founder-card-surface founder-card-shadow relative z-[1] aspect-[3/2] w-full overflow-hidden rounded-[14px] will-change-transform select-none"
            >
              {/* Crisp Vector Spirit Star Shard (exact Figma 35:741 proportional placement on 600x400) */}
              <div
                ref={founderAccentRef}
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
                  src={cardAccentSilhouetteSvg}
                  alt=""
                  width={1624}
                  height={1537}
                  className="block h-full w-full"
                />
              </div>

              {/* Subtle film dither overlay eliminates 8-bit gradient banding on dark OLED displays */}
              <div
                aria-hidden="true"
                className="founder-card-grain pointer-events-none absolute inset-0 z-[1]"
              />

              {/* Interactive specular sheen */}
              <div
                ref={founderSheenRef}
                aria-hidden="true"
                className="card-sheen pointer-events-none absolute inset-0 z-[2] opacity-0 transition-opacity duration-300"
              />

              {/* Crisp Vector SPIRIT ★ SELECT Wordmark (exact Figma 35:906 on 600x400) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-10"
                style={{
                  left: '7%',
                  top: '8%',
                  width: '27.31%',
                  height: '18%',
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
                    width={43}
                    height={44}
                    className="block h-full w-full"
                  />
                </div>
              </div>

              {/* Crisp live Geist Mono Footer (exact Figma 35:742) */}
              <div
                aria-hidden="true"
                className="founder-card-mono pointer-events-none absolute inset-x-[6.83%] bottom-[10.75%] z-10 flex items-center justify-between whitespace-nowrap"
              >
                <span>FOUNDER</span>
                <span className="tabular-nums">7355</span>
              </div>

              {/* Crisp unclipped 1px inner border ring painted cleanly above every corner */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 rounded-[14px] ring-1 ring-inset ring-[#91cfff]/20"
              />
            </div>

            {/* Founder Copy Block (node 35:876) — elevated above card ambient shadow */}
            <div className="relative z-20 flex w-full flex-col items-start gap-[10px] px-[6px]">
              <h3 className="founder-title m-0 w-full">
                Founder. Первая волна
              </h3>
              <p className="founder-copy m-0 w-full text-pretty text-[#d3ddf8]">
                Тем, кто оформит подписку в первый месяц, мы выдаём номер
                Founder. Он остаётся с тобой навсегда, даже если подписку
                придётся отменить. Номер видно в профиле, на Стене основателей
                и в боте.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
