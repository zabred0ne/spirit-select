export interface BonusItem {
  id: string;
  navLabel: string;
  title: string;
  descriptionLines: string[];
}

export const BONUSES: BonusItem[] = [
  {
    id: 'partner-perks',
    navLabel: 'Перки партнёров',
    title: 'Перки партнёров.',
    descriptionLines: ['Промокод от партнёра клуба,', 'один в месяц.'],
  },
  {
    id: 'private-chat',
    navLabel: 'Закрытый чат',
    title: 'Закрытый чат.',
    descriptionLines: [
      'Общайся с другими подписчиками',
      'и задавай вопросы клубу.',
    ],
  },
  {
    id: 'open-praks',
    navLabel: 'Открытые праки',
    title: 'Открытые праки.',
    descriptionLines: [
      'В первые месяцы клуб проведёт один пробный тренировочный день.',
    ],
  },
  {
    id: 'spirit-vault',
    navLabel: 'Spirit Vault',
    title: 'Spirit Vault.',
    descriptionLines: [
      'Пробная распродажа клубного имущества, подписчики заходят первыми.',
    ],
  },
];
