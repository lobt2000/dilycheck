export type Participant = {
  id: string;
  name: string;
};

export type ItemShare = {
  participantId: string;
  qty: number;
  weight: number;
};

export type SplitMode = 'equal' | 'quantity' | 'weight';

export type SplitItem = {
  id: string;
  name: string;
  qty: number;
  unitPriceKop: number;
  discountKop: number;
  lineTotalKop: number;
  mode: 'shared' | 'selected';
  splitMode: SplitMode;
  shares: ItemShare[];
};

export type PersonItem = {
  name: string;
  amountKop: number;
};

export type PersonTotal = {
  id: string;
  name: string;
  sharedKop: number;
  personalKop: number;
  totalKop: number;
  personalNames: string[];
  personalItems: PersonItem[];
};

export type SplitResult = {
  people: PersonTotal[];
  sharedKop: number;
  personalKop: number;
  totalKop: number;
};

export type Debt = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountKop: number;
};

export type Settlement = {
  payerId: string;
  payerName: string;
  debts: Debt[];
  debtKop: number;
};
