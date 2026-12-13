export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'payment',
    question: 'Как оплатить?',
    answer:
      'На странице платёжного провайдера. Данные карты у нас не хранятся.',
  },
  {
    id: 'failed-charge',
    question: 'Что будет, если списание не прошло?',
    answer: 'Напомним обновить карту до отмены подписки.',
  },
  {
    id: 'pause',
    question: 'Как поставить паузу?',
    answer: 'В профиле, один раз в 6 месяцев, до 60 дней.',
  },
  {
    id: 'cancel',
    question: 'Как отменить?',
    answer: 'В профиле или боте.',
  },
  {
    id: 'promises-vs-bonuses',
    question: 'Чем «обещаем» отличается от бонусов?',
    answer:
      'Первое клуб делает для каждого подписчика, второе даёт, когда может.',
  },
  {
    id: 'qa-selection',
    question: 'Ответят ли на мой вопрос игроку?',
    answer: 'Вопросы отбираются, ответим не на все.',
  },
];
