import type { ReceiptImport } from '../import/types';
import { parseMoneyToKop } from './money';

export type FuelTrip = {
  liters: number;
  pricePerLiterKop: number;
  costKop: number;
};

function parsePositiveDecimal(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 ? value : null;
}

function parsePositivePriceKop(input: string): number | null {
  try {
    const kop = parseMoneyToKop(input);
    return kop > 0 ? kop : null;
  } catch {
    return null;
  }
}

export function calculateFuelTrip(
  kmRaw: string,
  consumptionRaw: string,
  priceRaw: string,
): FuelTrip | null {
  const km = parsePositiveDecimal(kmRaw);
  const consumption = parsePositiveDecimal(consumptionRaw);
  const pricePerLiterKop = parsePositivePriceKop(priceRaw);
  if (km == null || consumption == null || pricePerLiterKop == null) return null;

  const liters = (km * consumption) / 100;
  const costKop = Math.round(liters * pricePerLiterKop);
  if (costKop <= 0) return null;
  return { liters, pricePerLiterKop, costKop };
}

export function formatLiters(liters: number): string {
  const rounded = Math.round(liters * 1000) / 1000;
  return String(rounded).replace('.', ',');
}

export function fuelReceipt(trip: FuelTrip): ReceiptImport {
  return {
    receiptId: null,
    boughtAt: null,
    totalKop: trip.costKop,
    warning: null,
    items: [
      {
        name: 'Пальне',
        qty: trip.liters,
        unitPriceKop: trip.pricePerLiterKop,
        discountKop: 0,
        lineTotalKop: trip.costKop,
      },
    ],
  };
}
