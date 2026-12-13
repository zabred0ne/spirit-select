import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { FAQ_ITEMS } from '../data/faq';
import featuresBgShardSvg from '../assets/features-bg-shard.svg';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function FaqSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const shardWrapRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dividerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const footerNavRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const shard = shardWrapRef.current;
      const rows = rowRefs.current.filter(Boolean) as HTMLDivElement[];
      const dividers = dividerRefs.current.filter(Boolean) as HTMLDivElement[];
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (shard) gsap.set(shard, { opacity: 1, scale: 1 });
        gsap.set(rows, { opacity: 1, y: 0, filter: 'none' });
        gsap.set(dividers, { scaleX: 1, opacity: 1 });
        if (footerNavRef.current) {
          gsap.set(footerNavRef.current, { opacity: 1, y: 0 });
        }
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        let hasEntered = false;
        let enterTl: gsap.core.Timeline | null = null;
        let shardTween: gsap.core.Tween | null = null;

        const setShardHidden = () => {
          shardTween?.kill();
          if (shard) {
            gsap.set(shard, { opacity: 0, scale: 1.04 });
          }
        };

        const showShard = () => {
          if (!shard) return;
          shardTween?.kill();
          shardTween = gsap.to(shard, {
            opacity: 1,
            scale: 1,
            duration: 1.5,
            delay: 0.18,
            ease: 'power2.out',
            clearProps: 'transform',
          });
        };

        const hideShardSmooth = () => {
          if (!shard) return;
          shardTween?.kill();
          shardTween = gsap.to(shard, {
            opacity: 0,
            scale: 1.04,
            duration: 0.45,
            ease: 'power2.out',
          });
        };

        const setPreEnter = () => {
          hasEntered = false;
          enterTl?.kill();
          gsap.set(rows, { opacity: 0, y: 24, filter: 'blur(7px)' });
          gsap.set(dividers, {
            scaleX: 0,
            opacity: 0,
            transformOrigin: 'left center',
          });
          if (footerNavRef.current) {
            gsap.set(footerNavRef.current, { opacity: 0, y: 10 });
          }
        };

        const playEnter = () => {
          if (hasEntered) return;
          hasEntered = true;
          enterTl?.kill();

          enterTl = gsap.timeline();

          if (rows.length) {
            enterTl.to(
              rows,
              {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.68,
                stagger: 0.075,
                ease: 'power3.out',
                clearProps: 'transform,filter',
              },
              0
            );
          }

          if (dividers.length) {
            enterTl.to(
              dividers,
              {
                scaleX: 1,
                opacity: 1,
                duration: 0.66,
                stagger: 0.075,
                ease: 'power3.out',
              },
              0.08
            );
          }

          if (footerNavRef.current) {
            enterTl.to(
              footerNavRef.current,
              {
                opacity: 1,
                y: 0,
                duration: 0.52,
                ease: 'power2.out',
                clearProps: 'transform',
              },
              0.42
            );
          }
        };

        setPreEnter();
        setShardHidden();

        const enterTrigger = ScrollTrigger.create({
          trigger: section,
          start: 'top 35%',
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
          start: 'top 92%',
          refreshPriority: -10,
          onLeaveBack: setPreEnter,
        });

        // Diagonal shard blooms in late, only once FAQ has fully cleared the Curtain transition
        const shardTrigger = ScrollTrigger.create({
          trigger: section,
          start: 'top 8%',
          refreshPriority: -10,
          onEnter: showShard,
          onEnterBack: showShard,
          onLeaveBack: hideShardSmooth,
          onRefresh: (self) => {
            if (window.scrollY > 0 && self.progress > 0) {
              showShard();
            }
          },
        });

        return () => {
          enterTl?.kill();
          shardTween?.kill();
          enterTrigger.kill();
          resetTrigger.kill();
          shardTrigger.kill();
        };
      });

      return () => {
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      id="faq"
      aria-label="Вопросы и ответы Spirit Select"
      className="relative z-[4] flex min-h-lvh w-full overflow-hidden bg-transparent"
    >
      <div
        data-transition-stage="faq"
        className="faq-canvas relative flex min-h-lvh w-full flex-col items-center justify-center overflow-hidden px-5 pt-24 pb-12 md:pt-28 md:pb-24"
      >
        {/* Clean Figma geometric diagonal shard vector (35:1079) — blooms in late once FAQ fills the viewport */}
        <div
          ref={shardWrapRef}
          aria-hidden="true"
          className="hero-shard-fade pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden opacity-0 select-none will-change-transform"
        >
          <div className="relative aspect-[16/9] min-h-full min-w-full shrink-0">
            <img
              src={featuresBgShardSvg}
              alt=""
              width={3370}
              height={3961}
              className="pointer-events-none absolute block max-w-none"
              style={{
                left: '-39.7396%',
                top: '-133.4259%',
                width: '175.5208%',
                height: '366.7593%',
              }}
            />
          </div>
        </div>

        {/* Centered 800px Figma Q&A List (node 35:933) */}
        <div className="relative z-10 flex w-full max-w-[800px] flex-col gap-5 sm:gap-[28px]">
          {FAQ_ITEMS.map((item, idx) => {
            const isLast = idx === FAQ_ITEMS.length - 1;

            return (
              <div key={item.id} className="contents">
                <div
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  className="flex w-full flex-col items-start gap-2 sm:gap-[10px]"
                >
                  <h2 className="faq-question m-0">{item.question}</h2>
                  <p className="faq-answer m-0 text-[#d3ddf8]">
                    {item.answer}
                  </p>
                </div>

                {!isLast && (
                  <div
                    ref={(el) => {
                      dividerRefs.current[idx] = el;
                    }}
                    aria-hidden="true"
                    className="faq-divider"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom-left legal/contacts navigation (in-flow on mobile so it never overlaps; exact Figma 35:995 on md+) */}
        <footer
          ref={footerNavRef}
          aria-label="Дополнительная информация"
          className="relative z-10 mt-12 flex w-full max-w-[800px] items-center gap-6 md:absolute md:bottom-4 md:left-5 md:mt-0 md:w-auto md:max-w-none"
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
      </div>
    </section>
  );
}
