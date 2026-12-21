export type ImportedItem = {
  name: string;
  qty: number;
  unitPriceKop: number;
  discountKop: number;
  lineTotalKop: number;
};

export type ReceiptImport = {
  receiptId: string | null;
  boughtAt: string | null;
  totalKop: number;
  items: ImportedItem[];
  warning: string | null;
};

export type FiscalQr = {
  id: string;
  fn: string;
  sm: string;
  date: string;
  time: string;
  mac: string | null;
};
