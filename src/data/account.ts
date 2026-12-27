import perkDiscountWebp from '../assets/account/perk-discount.webp';
import perkVotingWebp from '../assets/account/perk-voting.webp';
import perkTournamentWebp from '../assets/account/perk-tournament.webp';
import perkQaWebp from '../assets/account/perk-qa.webp';
import perkChatWebp from '../assets/account/perk-chat.webp';
import perkPartnersWebp from '../assets/account/perk-partners.webp';

export interface AccountPerkItem {
  id: string;
  title: string;
  status: string;
  statusTone: 'active' | 'muted';
  actionLabel: string;
  disabled?: boolean;
  iconSrc: string;
  iconSizePx: number;
}

export interface PaymentHistoryRow {
  id: string;
  date: string;
  amount: string;
  cardLast4: string;
  status: 'paid' | 'error';
  statusLabel: string;
}

export const ACCOUNT_PROFILE = {
  fullName: 'Константин Петропавловский',
  memberSince: 'Участник закрытого клуба с 21 сентября 2026',
  cardTier: 'MEMBER',
  cardNumber: '0009',
  referralUrl: 'https://select.teamspirit.gg/r/jGsg3',
} as const;

export const ACCOUNT_SUBSCRIPTION = {
  planTitle: 'Годовой тариф',
  nextCharge: 'Следующее списание 28 декабря 2027',
  priceLabel: '3 500 ₽ / год',
  cardLast4: '9567',
  pauseRemaining: '(Осталось 43 дня)',
} as const;

export const ACCOUNT_PERKS: AccountPerkItem[] = [
  {
    id: 'shop-discount',
    title: 'Скидка в магазине',
    status: 'Активна',
    statusTone: 'active',
    actionLabel: 'Перейти в магазин',
    iconSrc: perkDiscountWebp,
    iconSizePx: 186,
  },
  {
    id: 'voting',
    title: 'Голосование',
    status: 'Активно',
    statusTone: 'active',
    actionLabel: 'Перейти в Telegram',
    iconSrc: perkVotingWebp,
    iconSizePx: 186,
  },
  {
    id: 'road-to-tournament',
    title: 'Путь на турнир',
    status: 'Регистрация открыта',
    statusTone: 'active',
    actionLabel: 'Отправить заявку',
    iconSrc: perkTournamentWebp,
    iconSizePx: 172,
  },
  {
    id: 'ask-players',
    title: 'Вопрос игрокам',
    status: 'Приём закрыт',
    statusTone: 'muted',
    actionLabel: 'Написать вопрос',
    disabled: true,
    iconSrc: perkQaWebp,
    iconSizePx: 164,
  },
  {
    id: 'private-chat',
    title: 'Закрытый чат',
    status: 'Вы вступили',
    statusTone: 'muted',
    actionLabel: 'Перейти в Telegram',
    iconSrc: perkChatWebp,
    iconSizePx: 176,
  },
  {
    id: 'partner-perks',
    title: 'Перки партнёров',
    status: 'Не получены',
    statusTone: 'muted',
    actionLabel: 'Посмотреть все',
    iconSrc: perkPartnersWebp,
    iconSizePx: 186,
  },
];

export const PAYMENT_HISTORY: PaymentHistoryRow[] = [
  {
    id: 'pay-1',
    date: '28 ноября 2026',
    amount: '3500 ₽',
    cardLast4: '9567',
    status: 'paid',
    statusLabel: 'Оплачено',
  },
  {
    id: 'pay-2',
    date: '29 октября 2026',
    amount: '350 ₽',
    cardLast4: '9567',
    status: 'paid',
    statusLabel: 'Оплачено',
  },
  {
    id: 'pay-3',
    date: '28 октября 2026',
    amount: '350 ₽',
    cardLast4: '9567',
    status: 'error',
    statusLabel: 'Ошибка',
  },
  {
    id: 'pay-4',
    date: '28 сентября 2026',
    amount: '350 ₽',
    cardLast4: '9567',
    status: 'paid',
    statusLabel: 'Оплачено',
  },
  {
    id: 'pay-5',
    date: '28 августа 2026',
    amount: '350 ₽',
    cardLast4: '9567',
    status: 'paid',
    statusLabel: 'Оплачено',
  },
  {
    id: 'pay-6',
    date: '28 июля 2026',
    amount: '350 ₽',
    cardLast4: '9567',
    status: 'paid',
    statusLabel: 'Оплачено',
  },
];
