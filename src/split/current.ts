import { EXAMPLE_RECEIPT_ID } from './exampleReceipt';

export type CurrentSplitCandidate = {
  source: string;
  receiptId: string | null;
  itemCount: number;
};

export function isLeftoverDemo(split: { source: string; receiptId: string | null }): boolean {
  return split.source === 'example' && split.receiptId === EXAMPLE_RECEIPT_ID;
}

export function shouldClearLeftoverDemo(
  homeReady: boolean,
  split: CurrentSplitCandidate | null,
): boolean {
  return !homeReady && !!split && isLeftoverDemo(split);
}

export function isRealCurrentSplit(split: CurrentSplitCandidate | null): boolean {
  return !!split && split.itemCount > 0;
}
