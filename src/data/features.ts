export interface FeatureItem {
  id: string;
  title: string;
  description: string;
}

export const FEATURES: FeatureItem[] = [
  {
    id: 'early-access',
    title: 'Ранний доступ к дропам.',
    description: 'Покупай новый мерч за 24 до 48 часов до открытия продаж.',
  },
  {
    id: 'merch-discount',
    title: 'Скидка 10% на мерч.',
    description: 'Считается в корзине сама, пока подписка активна.',
  },
  {
    id: 'founder',
    title: 'Founder.',
    description:
      'Оформи подписку в первый месяц и получи свой номер и место на Стене основателей.',
  },
  {
    id: 'qa-players',
    title: 'Q&A с игроками.',
    description: 'Шесть выпусков в год. Вопросы отбираются, ответим не на все.',
  },
  {
    id: 'voting',
    title: 'Голосование.',
    description:
      'Раз в месяц выбираешь из двух или трёх вариантов и видишь, что решилось.',
  },
  {
    id: 'road-to-tournament',
    title: 'Путь на турнир.',
    description:
      'Два раза в год разыгрываем поездку на турнир, пакет или денежная альтернатива.',
  },
];
