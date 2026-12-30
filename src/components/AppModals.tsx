import { useEffect, useId, useRef, useState } from 'react';
import { ModalShell } from './ModalShell';
import copyIconSvg from '../assets/account/icon-copy.svg';
import chevronDownSvg from '../assets/account/icon-chevron-down.svg';
import checkboxCheckedSvg from '../assets/account/icon-checkbox-checked.svg';

export type AppModalId =
  | 'pause'
  | 'resume'
  | 'change-plan'
  | 'welcome'
  | 'subscribe'
  | 'cancel'
  | 'partner-perks'
  | 'ask-player'
  | 'tournament';

export interface ModalCatalogEntry {
  id: AppModalId;
  group: 'Основные' | 'Подписка' | 'Преимущества';
  label: string;
}

export const APP_MODAL_CATALOG: ModalCatalogEntry[] = [
  { id: 'pause', group: 'Основные', label: 'Взять паузу' },
  { id: 'resume', group: 'Основные', label: 'Возобновление подписки' },
  { id: 'change-plan', group: 'Основные', label: 'Изменение тарифа' },
  { id: 'welcome', group: 'Основные', label: 'Ты в Spirit Select' },
  { id: 'subscribe', group: 'Подписка', label: 'Оформление подписки' },
  { id: 'cancel', group: 'Подписка', label: 'Отмена подписки' },
  { id: 'partner-perks', group: 'Преимущества', label: 'Перки партнёров' },
  { id: 'ask-player', group: 'Преимущества', label: 'Вопрос игроку' },
  { id: 'tournament', group: 'Преимущества', label: 'Путь на турнир' },
];

interface PartnerPromoItem {
  id: string;
  title: string;
  subtitle: string;
  code?: string;
  used?: boolean;
}

const PARTNER_PROMOS: PartnerPromoItem[] = [
  {
    id: 'mycsgo',
    title: 'Бонус к пополнению +30%',
    subtitle: 'Промокод от MyCSGO',
    code: 'SJG268X4',
  },
  {
    id: 'betboom',
    title: 'Фриспины на 1000 ₽',
    subtitle: 'Промокод от BetBoom',
    used: true,
  },
  {
    id: 'zowie',
    title: 'Скидка -10% в официальном магазине',
    subtitle: 'Промокод от Zowie',
    code: 'OGS267PQRY',
  },
];

const PLAYER_OPTIONS = [
  'Любому игроку',
  'donk',
  'sh1ro',
  'chopper',
  'magixx',
  'zont1x',
  'Yatoro',
  'Larl',
  'Collapse',
  'Miposhka',
] as const;

const QUESTION_MAX_CHARS = 280;

const MODAL_BTN_BASE =
  'flex w-full items-center justify-center rounded-[12px] border-0 px-[24px] pt-[16px] pb-[18px] text-[18px] leading-[24px] tracking-[0.01em] whitespace-nowrap transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 sm:pt-[18px] sm:pb-[20px] sm:text-[20px]';

const MODAL_BTN_SECONDARY = `${MODAL_BTN_BASE} cursor-pointer bg-[#1d2135] font-medium text-[#d3ddf8] hover:bg-[#252b44] hover:text-white active:scale-[0.99]`;
const MODAL_BTN_PRIMARY = `${MODAL_BTN_BASE} cursor-pointer bg-gradient-to-l from-[#d3ddf8] to-white font-semibold text-[#0f121f] hover:brightness-105 active:scale-[0.99]`;
const MODAL_BTN_DISABLED = `${MODAL_BTN_BASE} cursor-not-allowed bg-[#161a2a] font-medium text-[#7786ae]/50`;
const MODAL_BTN_DANGER = `${MODAL_BTN_BASE} cursor-pointer bg-[#ff3131]/15 font-semibold text-[#f68888] hover:bg-[#ff3131]/25 active:scale-[0.99]`;

interface AppModalsProps {
  activeModal: AppModalId | null;
  onClose: () => void;
  onSwitchModal: (next: AppModalId) => void;
  onSubscribeProceed?: () => void;
  onConfirmPause?: () => void;
  onConfirmResume?: () => void;
}

export function AppModals({
  activeModal,
  onClose,
  onSwitchModal,
  onSubscribeProceed,
  onConfirmPause,
  onConfirmResume,
}: AppModalsProps) {
  const titleId = useId();

  // Interactive state for "Оформление подписки" checkboxes
  const [agreeAge, setAgreeAge] = useState(false);
  const [agreePersonalData, setAgreePersonalData] = useState(false);

  // Interactive state for "Перки партнёров" copy feedback
  const [copiedPromoId, setCopiedPromoId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Interactive state for "Вопрос игроку" form
  const [selectedPlayer, setSelectedPlayer] = useState<string>(PLAYER_OPTIONS[0]);
  const [playerMenuOpen, setPlayerMenuOpen] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [questionSent, setQuestionSent] = useState(false);
  const playerDropdownRef = useRef<HTMLDivElement>(null);
  const sendCloseTimerRef = useRef<number | null>(null);

  // Reset per-modal form state whenever a different modal opens
  useEffect(() => {
    if (sendCloseTimerRef.current !== null) {
      window.clearTimeout(sendCloseTimerRef.current);
      sendCloseTimerRef.current = null;
    }
    if (!activeModal) return;
    setAgreeAge(false);
    setAgreePersonalData(false);
    setCopiedPromoId(null);
    setPlayerMenuOpen(false);
    setSelectedPlayer(PLAYER_OPTIONS[0]);
    setQuestionText('');
    setQuestionSent(false);
  }, [activeModal]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (sendCloseTimerRef.current !== null) {
        window.clearTimeout(sendCloseTimerRef.current);
      }
    };
  }, []);

  // Close player dropdown on outside click
  useEffect(() => {
    if (!playerMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        playerDropdownRef.current &&
        !playerDropdownRef.current.contains(e.target as Node)
      ) {
        setPlayerMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [playerMenuOpen]);

  const handleCopyCode = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedPromoId(id);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedPromoId((curr) => (curr === id ? null : curr));
    }, 1800);
  };

  const canProceedSubscribe = agreeAge && agreePersonalData;
  const remainingChars = Math.max(0, QUESTION_MAX_CHARS - questionText.length);
  const maxWidthClass =
    activeModal === 'partner-perks' ? 'max-w-[800px]' : 'max-w-[700px]';

  return (
    <ModalShell
      open={activeModal !== null}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass={maxWidthClass}
    >
      {/* 1. Взять паузу (Figma 148:796) */}
      {activeModal === 'pause' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Взять паузу
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Пауза начнётся 18 декабря 2026, когда закончится оплаченный
              период. Взять её можно раз в 6 месяцев.
            </p>
          </div>
          <button
            type="button"
            data-modal-autofocus
            onClick={() => {
              onConfirmPause?.();
              onClose();
            }}
            className={MODAL_BTN_SECONDARY}
          >
            Взять паузу
          </button>
        </>
      )}

      {/* 2. Возобновление подписки (Figma 148:805) */}
      {activeModal === 'resume' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Возобновление подписки
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Завершить паузу? С вашей карты будет сразу списано 350 ₽ за
              месячный тариф подписки.
            </p>
          </div>
          <button
            type="button"
            data-modal-autofocus
            onClick={() => {
              onConfirmResume?.();
              onClose();
            }}
            className={MODAL_BTN_SECONDARY}
          >
            Возобновить подписку
          </button>
        </>
      )}

      {/* 3. Изменение тарифа (Figma 148:814) */}
      {activeModal === 'change-plan' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Изменение тарифа
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Вы собираетесь перейти на годовой тариф. Новый платёж составит
              3 500 ₽ / год, вместо текущих 4 200 ₽. Списание произойдёт
              мгновенно.
            </p>
          </div>
          <button
            type="button"
            data-modal-autofocus
            onClick={onClose}
            className={MODAL_BTN_SECONDARY}
          >
            Изменить тариф
          </button>
        </>
      )}

      {/* 4. Ты в Spirit Select (Figma 148:823 & 148:1032) */}
      {activeModal === 'welcome' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Ты в Spirit Select
            </h2>
            <div className="w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              <p className="m-0">
                Спасибо за преданность и интерес к нашему клубу.
              </p>
              <p className="m-0">
                Ты можешь ознакомиться со всеми преимуществами в личном
                кабинете. Для начала, можешь вступить в закрытый чат.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-modal-autofocus
            onClick={onClose}
            className={MODAL_BTN_SECONDARY}
          >
            Вступить в закрытый чат
          </button>
        </>
      )}

      {/* 5. Оформление подписки (Figma 148:870 unchecked + 148:887 checked) */}
      {activeModal === 'subscribe' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Оформление подписки
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Для продолжения, пожалуйста, примите необходимые соглашения.
              Также, продолжая, вы соглашаетесь с тем, что ознакомились с
              условиями{' '}
              <a
                href="#offer"
                onClick={(e) => e.preventDefault()}
                className="text-[#5d80e4] no-underline transition-opacity duration-200 hover:opacity-80"
              >
                публичной оферты
              </a>
              .
            </p>
          </div>

          <div className="flex w-full flex-col items-start gap-[16px] sm:gap-[20px]">
            <label className="group flex cursor-pointer items-center gap-[12px] select-none">
              <input
                type="checkbox"
                checked={agreeAge}
                onChange={(e) => setAgreeAge(e.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#1d2135] transition-colors duration-150 group-hover:bg-[#262c47] peer-focus-visible:ring-2 peer-focus-visible:ring-[#8daaff]/70"
              >
                {agreeAge && (
                  <img
                    src={checkboxCheckedSvg}
                    alt=""
                    width={22}
                    height={22}
                    className="block h-[22px] w-[22px]"
                  />
                )}
              </span>
              <span className="text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#d3ddf8] sm:text-[20px] sm:leading-[24px]">
                Я подтверждаю, что мне исполнилось 18 лет
              </span>
            </label>

            <label className="group flex cursor-pointer items-center gap-[12px] select-none">
              <input
                type="checkbox"
                checked={agreePersonalData}
                onChange={(e) => setAgreePersonalData(e.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#1d2135] transition-colors duration-150 group-hover:bg-[#262c47] peer-focus-visible:ring-2 peer-focus-visible:ring-[#8daaff]/70"
              >
                {agreePersonalData && (
                  <img
                    src={checkboxCheckedSvg}
                    alt=""
                    width={22}
                    height={22}
                    className="block h-[22px] w-[22px]"
                  />
                )}
              </span>
              <span className="text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#d3ddf8] sm:text-[20px] sm:leading-[24px]">
                Я даю согласие на обработку персональных данных
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={!canProceedSubscribe}
            onClick={() => {
              if (!canProceedSubscribe) return;
              if (onSubscribeProceed) {
                onSubscribeProceed();
              } else {
                onSwitchModal('welcome');
              }
            }}
            className={
              canProceedSubscribe ? MODAL_BTN_PRIMARY : MODAL_BTN_DISABLED
            }
          >
            Перейти к оплате
          </button>
        </>
      )}

      {/* 6. Отмена подписки (Figma 148:906) */}
      {activeModal === 'cancel' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Отмена подписки
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Ты уверен, что хочешь отменить подписку? После отмены твои
              преимущества всё ещё будут доступны до 17 января 2027. Номер
              Founder останется за тобой.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:gap-[16px]">
            <button
              type="button"
              onClick={onClose}
              className={`${MODAL_BTN_DANGER} sm:flex-1`}
            >
              Отменить
            </button>
            <button
              type="button"
              data-modal-autofocus
              onClick={() => onSwitchModal('pause')}
              className={`${MODAL_BTN_SECONDARY} sm:flex-1`}
            >
              Взять паузу
            </button>
          </div>
        </>
      )}

      {/* 7. Перки партнёров (Figma 148:998, 800px wide) */}
      {activeModal === 'partner-perks' && (
        <>
          <h2 id={titleId} className="login-modal-title m-0 w-full pr-8">
            Перки партнёров
          </h2>

          <div className="flex w-full flex-col gap-[12px] sm:gap-[16px]">
            {PARTNER_PROMOS.map((promo) => {
              const isCopied = copiedPromoId === promo.id;

              return (
                <div
                  key={promo.id}
                  className={`flex w-full flex-col items-start justify-between gap-3 rounded-[12px] px-5 py-4 sm:flex-row sm:items-center sm:px-[24px] sm:pt-[18px] sm:pb-[20px] ${
                    promo.used ? 'bg-[#161a2a]' : 'bg-[#1d2135]'
                  }`}
                >
                  <div className="flex flex-col items-start gap-[4px] text-[16px] leading-[22px] tracking-[0.01em] sm:text-[20px] sm:leading-[24px]">
                    <p className="m-0 font-medium text-[#d3ddf8]">
                      {promo.title}
                    </p>
                    <p className="m-0 font-normal text-[#a2aecc]">
                      {promo.subtitle}
                    </p>
                  </div>

                  {promo.used ? (
                    <span className="shrink-0 text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#a2aecc] sm:text-[20px] sm:leading-[24px]">
                      Уже использован
                    </span>
                  ) : (
                    promo.code && (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(promo.id, promo.code!)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-[6px] border-0 bg-transparent p-0 text-[16px] leading-[22px] font-medium tracking-[0.01em] text-[#5d80e4] transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d80e4]/60 sm:text-[18px]"
                      >
                        <img
                          src={copyIconSvg}
                          alt=""
                          width={20}
                          height={20}
                          className="block h-[20px] w-[20px] shrink-0"
                        />
                        <span>{isCopied ? 'Скопировано' : promo.code}</span>
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* 8. Вопрос игроку (Figma 148:966) */}
      {activeModal === 'ask-player' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Вопрос игроку
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Один вопрос на выпуск, но ответим не на все.
            </p>
          </div>

          {/* Player Select Dropdown */}
          <div ref={playerDropdownRef} className="relative w-full">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={playerMenuOpen}
              onClick={() => setPlayerMenuOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border-0 bg-[#1d2135] px-5 pt-[16px] pb-[18px] text-left text-[18px] leading-[24px] font-medium tracking-[0.01em] text-[#d3ddf8] transition-colors duration-200 hover:bg-[#252b44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8daaff]/70 sm:px-[24px] sm:pt-[18px] sm:pb-[20px] sm:text-[20px]"
            >
              <span>{selectedPlayer}</span>
              <img
                src={chevronDownSvg}
                alt=""
                width={18}
                height={18}
                className={`block h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${
                  playerMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {playerMenuOpen && (
              <ul
                role="listbox"
                aria-label="Выбор игрока"
                className="absolute inset-x-0 top-[calc(100%+8px)] z-30 m-0 max-h-[240px] list-none overflow-y-auto rounded-[12px] border border-[#d3ddf8]/10 bg-[#161a2d] p-1.5 shadow-[0_16px_40px_rgba(2,4,12,0.65)]"
              >
                {PLAYER_OPTIONS.map((player) => {
                  const isSelected = player === selectedPlayer;
                  return (
                    <li key={player} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlayer(player);
                          setPlayerMenuOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] border-0 px-4 py-2.5 text-left text-[16px] leading-[22px] tracking-[0.01em] transition-colors duration-150 sm:text-[18px] ${
                          isSelected
                            ? 'bg-[#252b44] font-medium text-white'
                            : 'bg-transparent font-normal text-[#d3ddf8] hover:bg-[#1d2135]'
                        }`}
                      >
                        {player}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Question Textarea + live remaining characters counter */}
          <div className="flex w-full flex-col items-start gap-[10px] sm:gap-[12px]">
            <textarea
              value={questionText}
              onChange={(e) => {
                setQuestionText(e.target.value.slice(0, QUESTION_MAX_CHARS));
                if (questionSent) setQuestionSent(false);
              }}
              maxLength={QUESTION_MAX_CHARS}
              placeholder="Твой вопрос"
              aria-label="Твой вопрос"
              className="h-[124px] w-full resize-none rounded-[12px] border-0 bg-[#1d2135] px-5 pt-[16px] pb-[18px] text-[18px] leading-[24px] font-normal tracking-[0.01em] text-[#d3ddf8] placeholder-[#a2aecc] transition-colors duration-200 focus:bg-[#222740] focus:outline-none focus:ring-2 focus:ring-[#8daaff]/60 sm:px-[24px] sm:pt-[18px] sm:pb-[20px] sm:text-[20px]"
            />
            <div className="flex w-full items-center justify-between px-[4px]">
              <span className="text-[16px] leading-[22px] font-normal tracking-[0.01em] text-[#515e82] tabular-nums sm:text-[20px] sm:leading-[24px]">
                {questionSent
                  ? 'Вопрос отправлен!'
                  : `Осталось ${remainingChars} знаков`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!questionText.trim()) return;
              setQuestionSent(true);
              if (sendCloseTimerRef.current !== null) {
                window.clearTimeout(sendCloseTimerRef.current);
              }
              sendCloseTimerRef.current = window.setTimeout(() => {
                sendCloseTimerRef.current = null;
                onClose();
              }, 700);
            }}
            className={MODAL_BTN_PRIMARY}
          >
            Отправить
          </button>
        </>
      )}

      {/* 9. Путь на турнир (Figma 148:985) */}
      {activeModal === 'tournament' && (
        <>
          <div className="flex w-full flex-col items-start gap-[14px] pr-8 sm:gap-[16px]">
            <h2 id={titleId} className="login-modal-title m-0 w-full">
              Путь на турнир
            </h2>
            <p className="m-0 w-full text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] text-pretty sm:text-[20px] sm:leading-[30px]">
              Для продолжения, пожалуйста, примите необходимые соглашения.
              Также, продолжая, вы соглашаетесь с тем, что ознакомились с
              условиями{' '}
              <a
                href="#offer"
                onClick={(e) => e.preventDefault()}
                className="text-[#5d80e4] no-underline transition-opacity duration-200 hover:opacity-80"
              >
                публичной оферты
              </a>
              .
            </p>
          </div>

          <div className="flex flex-col items-start gap-[6px]">
            <span className="text-[16px] leading-[24px] font-normal tracking-[0.01em] text-[#a2aecc] sm:text-[20px] sm:leading-[30px]">
              Сроки проведения
            </span>
            <span className="text-[20px] leading-[28px] font-semibold tracking-[-0.03em] text-[#d3ddf8] sm:text-[24px] sm:leading-[32px]">
              28 декабря 2026 - 14 января 2027
            </span>
          </div>

          <button
            type="button"
            data-modal-autofocus
            onClick={onClose}
            className={MODAL_BTN_PRIMARY}
          >
            Участвовать
          </button>
        </>
      )}
    </ModalShell>
  );
}
