import type { Participant, SplitItem } from './types';

export const exampleParticipants: Participant[] = [
  { id: 'natalia', name: 'Наталя' },
  { id: 'bohdan', name: 'Богдан' },
  { id: 'yura', name: 'Юра' },
  { id: 'iura', name: 'Йура' },
  { id: 'ihor', name: 'Ігор' },
  { id: 'khrystyna', name: 'Христина' },
];

function shared(
  id: string,
  name: string,
  qty: number,
  unitPriceKop: number,
  lineTotalKop: number,
  discountKop = 0,
): SplitItem {
  return {
    id,
    name,
    qty,
    unitPriceKop,
    discountKop,
    lineTotalKop,
    mode: 'shared',
    splitMode: 'equal',
    shares: [],
  };
}

export const exampleItems: SplitItem[] = [
  shared('1', 'Пакет майка 29х50', 2, 990, 1980),
  shared('2', 'Піца Цезаре 500 г Кухарочка', 1, 17990, 17990),
  shared('3', 'Піца Гавайська 500 г Кухарочка', 1, 17990, 17990),
  shared('4', 'Біопакет фасовка 27х36', 4, 170, 680),
  shared('5', 'Лаваш круглий 180 г Agrola', 2, 6990, 13980),
  shared('6', 'Чипси картопляні Люкс сметана/цибуля 170 г', 1, 9600, 9600),
  {
    id: '7',
    name: "Пиво біле Fruter кавун/м'ята 4% 0,5 л",
    qty: 1,
    unitPriceKop: 3790,
    discountKop: 0,
    lineTotalKop: 3790,
    mode: 'selected',
    splitMode: 'equal',
    shares: [{ participantId: 'iura', qty: 1, weight: 1 }],
  },
  shared('8', 'Печиво Lovita Soft Cream Cookies Hazeln 127 г', 1, 3550, 3550),
  shared('9', 'Печиво Lovita Classic Cookies шматки глазурі 150 г', 1, 3890, 3890),
  shared('10', 'Кавовий напій Jacobs Iced Latte Salt Caram 21,3 г', 2, 2050, 4100),
  shared('11', 'Напій кавовий Nescafe Irish Cappuccino 14 г', 2, 1790, 3580),
  shared('12', 'Сир Сулугуні 45% 200 г Яготинське', 1, 8490, 8490),
  shared('13', 'Вода питна н/газ 2 л Добра Вода', 1, 2890, 2890),
  shared('14', 'Напій смак лимона с/газ 1,5 л Добра Вода', 1, 2990, 2990),
  shared('15', 'Мандарин клементин фас. 1 кг То є Файно', 1, 10490, 10490),
  shared('16', 'Помідори чері 250 г То є Файно', 1, 5990, 5990),
  {
    id: '17',
    name: 'Пиво Kronenbourg Blanc 4,8% 0,46 л',
    qty: 2,
    unitPriceKop: 7690,
    discountKop: 5400,
    lineTotalKop: 9980,
    mode: 'selected',
    splitMode: 'quantity',
    shares: [
      { participantId: 'yura', qty: 1, weight: 1 },
      { participantId: 'bohdan', qty: 1, weight: 1 },
    ],
  },
  shared('18', 'Перець болгарський солодкий червоний', 0.178, 24990, 4448),
  shared('19', 'Кукурудзяні палички солодкі н/глаз. молоко 140 г', 1, 3250, 3250),
  shared('20', 'Багет сушений пшеничний смак сиру 75 г Jokers', 1, 3190, 3190),
  shared('21', 'Чай обліпиха/імбир концентрат саше 50 г Асканія', 3, 2790, 8370),
  shared('22', "Чай апельсин/м'ята концентрат саше 50 г Асканія", 2, 2850, 5700),
  shared('23', "Чай малина/м'ята концентрат саше 50 г Асканія", 1, 2990, 2990),
  {
    id: '24',
    name: 'Хустинки паперові Classic 3-шар. Velvet',
    qty: 1,
    unitPriceKop: 890,
    discountKop: 0,
    lineTotalKop: 890,
    mode: 'selected',
    splitMode: 'equal',
    shares: [{ participantId: 'yura', qty: 1, weight: 1 }],
  },
  {
    id: '25',
    name: "Сік томатний з м'якоттю і сіллю 0,95 л Наш Сік",
    qty: 1,
    unitPriceKop: 5390,
    discountKop: 0,
    lineTotalKop: 5390,
    mode: 'selected',
    splitMode: 'equal',
    shares: [{ participantId: 'natalia', qty: 1, weight: 1 }],
  },
  shared('26', 'Соус Цезар д/п 180 г Щедро', 1, 3290, 3290),
];

export const EXAMPLE_RECEIPT_ID = 'M5M89MtorFE';
export const EXAMPLE_BOUGHT_AT = '2026-12-19 16:07:37';
