import { OfficeCore } from './office';
import { HOUR, type DEmployee, type OfficeState } from './state';

/**
 * The same small company as the backend demo data, with a month of history behind it.
 * Built through the real rules, so every document has a consistent route, log and notifications.
 * All people, companies and requisites are invented.
 */

const DAY = 24 * HOUR;

const EMPLOYEES: DEmployee[] = [
  {
    id: 1,
    login: 'ivanov',
    fullName: 'Иванов Пётр Сергеевич',
    position: 'Менеджер по закупкам',
    department: 'Отдел закупок',
    role: 'EMPLOYEE',
  },
  {
    id: 2,
    login: 'petrova',
    fullName: 'Петрова Анна Викторовна',
    position: 'Ведущий юрист',
    department: 'Юридический отдел',
    role: 'EMPLOYEE',
  },
  {
    id: 3,
    login: 'morozov',
    fullName: 'Морозов Денис Алексеевич',
    position: 'Юрист',
    department: 'Юридический отдел',
    role: 'EMPLOYEE',
  },
  {
    id: 4,
    login: 'sidorov',
    fullName: 'Сидоров Олег Ильич',
    position: 'Финансовый контролёр',
    department: 'Финансовая служба',
    role: 'EMPLOYEE',
  },
  {
    id: 5,
    login: 'belova',
    fullName: 'Белова Ирина Николаевна',
    position: 'Специалист по безопасности',
    department: 'Служба безопасности',
    role: 'EMPLOYEE',
  },
  {
    id: 6,
    login: 'kovaleva',
    fullName: 'Ковалёва Мария Андреевна',
    position: 'Операционный директор',
    department: 'Дирекция',
    role: 'EMPLOYEE',
  },
  {
    id: 7,
    login: 'orlova',
    fullName: 'Орлова Нина Павловна',
    position: 'Делопроизводитель',
    department: 'Канцелярия',
    role: 'CLERK',
  },
];

const [IVANOV, PETROVA, MOROZOV, SIDOROV, BELOVA, KOVALEVA, ORLOVA] = EMPLOYEES.map((e) => e.id);

const LEGAL = { mode: 'ANY' as const, approverIds: [PETROVA, MOROZOV] };
const MONEY = { mode: 'ALL' as const, approverIds: [SIDOROV, BELOVA] };
const DIRECTOR = { mode: 'ALL' as const, approverIds: [KOVALEVA] };
const FINANCE = { mode: 'ALL' as const, approverIds: [SIDOROV] };

const LEASE_V1 = `ИП Кузнецов Игорь Павлович, паспорт 4510 123456, именуемый «Арендодатель», и ООО «Северный ветер», именуемое «Арендатор», заключили договор аренды складского помещения площадью 340 кв. м.

1. Арендная плата — 400 000 рублей в месяц, вносится до 5 числа.
2. Обеспечительный платёж — одна месячная плата.
3. Срок аренды — 11 месяцев с возможностью продления.

Телефон Арендодателя: 8 (903) 555-12-34, СНИЛС 112-233-445 95.`;

const LEASE_V2 = `ИП Кузнецов Игорь Павлович, паспорт 4510 123456, именуемый «Арендодатель», и ООО «Северный ветер», именуемое «Арендатор», заключили договор аренды складского помещения площадью 340 кв. м.

1. Арендная плата — 410 000 рублей в месяц, вносится до 5 числа.
2. Обеспечительный платёж — одна месячная плата.
3. Срок аренды — 11 месяцев с возможностью продления.
4.3. Обеспечительный платёж возвращается Арендатору в течение 10 рабочих дней после подписания акта возврата помещения.

Телефон Арендодателя: 8 (903) 555-12-34, СНИЛС 112-233-445 95.`;

const FURNITURE = `ООО «Северный ветер», именуемое в дальнейшем «Покупатель», и ООО «Мебельная линия», именуемое в дальнейшем «Поставщик», заключили настоящий договор о нижеследующем.

1. Предмет договора
1.1. Поставщик обязуется поставить офисную мебель согласно спецификации (приложение 1), а Покупатель — принять и оплатить её.
1.2. Срок поставки — 20 рабочих дней с даты подписания договора.

2. Цена и порядок расчётов
2.1. Общая стоимость поставки составляет 1 480 000 рублей, включая НДС.
2.2. Покупатель вносит предоплату 30 % в течение пяти банковских дней.

3. Ответственность сторон
3.1. За просрочку поставки Поставщик уплачивает пеню 0,1 % от стоимости непоставленного товара за каждый день.

Контактное лицо Поставщика: менеджер Смирнов Андрей, тел. +7 912 345-67-89, a.smirnov@mebel-line.example.`;

const LAPTOPS = `Прошу согласовать закупку 12 ноутбуков для отдела продаж.

Текущие ноутбуки куплены в 2020 году, шесть из них уже не держат заряд, а на двух не запускается CRM-клиент новой версии. Ориентировочная стоимость — 95 000 рублей за единицу, всего 1 140 000 рублей.

Закупка предусмотрена бюджетом отдела на четвёртый квартал, статья «Оборудование».`;

const FREELANCER = `ООО «Северный ветер» («Заказчик») и Волкова Екатерина Сергеевна, применяющая налог на профессиональный доход («Исполнитель»), заключили договор на разработку фирменного стиля.

Исполнитель: ИНН 503016613107, паспорт серии 4612 № 778899, тел. +7 (926) 111-22-33, ekaterina.volkova@example.com. Оплата на карту 4111 1111 1111 1111.

1. Стоимость работ — 180 000 рублей.
2. Срок — 30 календарных дней.`;

const short = (text: string) =>
  `${text}\n\nОснование: служебная необходимость. Исполнитель — ответственный сотрудник подразделения.`;

export function seedOffice(now: number): OfficeState {
  const state: OfficeState = {
    employees: EMPLOYEES,
    documents: [],
    audit: [],
    notifications: [],
    templates: {
      CONTRACT: [LEGAL, MONEY, DIRECTOR],
      ORDER: [LEGAL, DIRECTOR],
      MEMO: [DIRECTOR],
      INVOICE: [FINANCE, DIRECTOR],
    },
    counters: {},
    seq: { document: 0, audit: 0, notification: 0 },
  };
  const office = new OfficeCore(state);
  const t = (daysAgo: number, hours = 0) => now - daysAgo * DAY + hours * HOUR;

  // A month of finished paperwork for the registry.
  const archive: [number, 'CONTRACT' | 'ORDER' | 'MEMO' | 'INVOICE', string, string][] = [
    [
      KOVALEVA,
      'ORDER',
      'О графике отпусков на 2027 год',
      'Утвердить график отпусков сотрудников на 2027 год (приложение 1).',
    ],
    [IVANOV, 'INVOICE', 'Счёт № 377 за питьевую воду', 'Оплатить счёт ООО «Чистый источник» на 14 200 рублей.'],
    [
      BELOVA,
      'MEMO',
      'О переносе серверной',
      'Прошу согласовать перенос серверной в помещение 214 с отдельной вентиляцией.',
    ],
    [
      IVANOV,
      'CONTRACT',
      'Договор на уборку офиса',
      'Ежедневная уборка помещений третьего этажа, 96 000 рублей в месяц.',
    ],
    [IVANOV, 'INVOICE', 'Счёт № 395 за канцтовары', 'Оплатить счёт ООО «Скрепка» на 23 750 рублей.'],
  ];
  archive.forEach(([author, type, title, body], i) => {
    const start = t(30 - i * 5);
    const doc = office.create(author, type, title, short(body), start);
    const route = state.templates[type]!.map((s) => ({
      ...s,
      approverIds: s.approverIds.filter((a) => a !== author),
    })).filter((s) => s.approverIds.length > 0);
    office.submit(author, doc.id, route, start + HOUR);
    let at = start + 3 * HOUR;
    for (const stage of route) {
      for (const approver of stage.mode === 'ANY' ? stage.approverIds.slice(0, 1) : stage.approverIds) {
        office.approve(approver, doc.id, '', (at += 2 * HOUR));
      }
    }
    office.register(ORLOVA, doc.id, at + 5 * HOUR);
  });

  const duty = office.create(
    KOVALEVA,
    'ORDER',
    'О дежурствах в праздничные дни',
    short(
      'Организовать дежурство службы поддержки 31 декабря — 8 января по графику (приложение 1). Работу в праздничные дни оплатить в двойном размере.',
    ),
    t(6),
  );
  office.submit(KOVALEVA, duty.id, [LEGAL], t(6, 1));
  office.approve(MOROZOV, duty.id, '', t(6, 3));
  office.register(ORLOVA, duty.id, t(5, 2));

  const invoice = office.create(
    IVANOV,
    'INVOICE',
    'Счёт № 412 за картриджи',
    'Счёт № 412 от ООО «Тонер-Сервис» за 40 картриджей для принтеров третьего этажа.\n\nСумма к оплате: 86 400 рублей, в том числе НДС 20 %.\nПолучатель: ООО «Тонер-Сервис», ИНН 7760181590, р/с 40702810900000000001.',
    t(2),
  );
  office.submit(IVANOV, invoice.id, [FINANCE, DIRECTOR], t(2, 1));
  office.approve(SIDOROV, invoice.id, 'Оплата в пределах бюджета', t(2, 4));
  office.approve(KOVALEVA, invoice.id, '', t(1, 2));

  const lease = office.create(IVANOV, 'CONTRACT', 'Договор аренды склада', LEASE_V1, t(3));
  office.submit(IVANOV, lease.id, [LEGAL, MONEY, DIRECTOR], t(3, 1));
  office.reject(MOROZOV, lease.id, 'Нет условия о порядке возврата обеспечительного платежа, добавьте п. 4.3', t(3, 6));
  office.edit(IVANOV, lease.id, lease.version, 'CONTRACT', 'Договор аренды склада', LEASE_V2, now - 7 * HOUR);
  office.submit(IVANOV, lease.id, [LEGAL, MONEY, DIRECTOR], now - 6 * HOUR);

  const delivery = office.create(
    IVANOV,
    'INVOICE',
    'Счёт № 87 за доставку мебели',
    'Оплатить счёт ООО «Быстрая перевозка» за доставку мебели на склад: 18 500 рублей.',
    t(1, -3),
  );
  office.submit(IVANOV, delivery.id, [FINANCE, DIRECTOR], t(1, -2));
  office.reject(SIDOROV, delivery.id, 'Нет акта выполненных работ, приложите его к счёту', t(1, 1));

  const furniture = office.create(IVANOV, 'CONTRACT', 'Договор поставки офисной мебели', FURNITURE, now - 30 * HOUR);
  office.submit(IVANOV, furniture.id, [LEGAL, MONEY, DIRECTOR], now - 28 * HOUR);
  office.approve(PETROVA, furniture.id, 'Замечаний нет', now - 20 * HOUR);
  office.approve(SIDOROV, furniture.id, '', now - 3 * HOUR);

  const laptops = office.create(IVANOV, 'MEMO', 'О закупке ноутбуков для отдела продаж', LAPTOPS, now - 31 * HOUR);
  office.submit(IVANOV, laptops.id, [DIRECTOR], now - 30 * HOUR);

  const rules = office.create(
    PETROVA,
    'MEMO',
    'Регламент проверки договоров юристами',
    short(
      'Предлагаю закрепить срок проверки договора юристом — два рабочих дня, для срочных — один день с пометкой «срочно» в названии.',
    ),
    now - 5 * HOUR,
  );
  office.submit(PETROVA, rules.id, [DIRECTOR], now - 4 * HOUR);

  office.create(IVANOV, 'CONTRACT', 'Договор с самозанятым дизайнером', FREELANCER, now - 1 * HOUR);

  office.tick(now);
  // Old news is already read; what happened in the last two days is not.
  state.notifications.forEach((n) => (n.read = n.createdAt < now - 2 * DAY));
  return state;
}
