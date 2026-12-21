import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  addManualItem,
  addParticipant,
  deleteItem,
  deleteParticipant,
  loadActiveSplit,
  renameParticipant,
  replaceReceipt,
  saveItem,
  seedExampleSplit,
  setJarUrl,
  type ActiveSplit,
} from '../db/queries';
import type { ReceiptImport } from '../import/types';
import { calculateSplit } from '../split/calculate';
import type { SplitItem, SplitResult } from '../split/types';

type SplitContextValue = {
  ready: boolean;
  split: ActiveSplit | null;
  result: SplitResult | null;
  error: string | null;
  loadExample: () => Promise<void>;
  importReceipt: (receipt: ReceiptImport, source: string) => Promise<void>;
  saveAssignment: (item: SplitItem) => Promise<void>;
  addItem: (item: { name: string; qty: number; unitPriceKop: number; discountKop: number }) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  addPerson: (name: string) => Promise<void>;
  renamePerson: (id: string, name: string) => Promise<void>;
  removePerson: (id: string) => Promise<void>;
  updateJar: (url: string) => Promise<void>;
};

const SplitContext = createContext<SplitContextValue | null>(null);

export function SplitProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [split, setSplit] = useState<ActiveSplit | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: ActiveSplit) => {
    setSplit(next);
    setError(null);
  }, []);

  const withSplit = useCallback(
    async (mutate: (current: ActiveSplit) => Promise<ActiveSplit>) => {
      if (!split) return;
      apply(await mutate(split));
    },
    [apply, split],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await loadActiveSplit();
        if (!cancelled) {
          setSplit(next);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Не вдалося відкрити чек');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const result = useMemo(() => {
    if (!split || split.participants.length === 0) return null;
    try {
      return calculateSplit(split.participants, split.items);
    } catch {
      return null;
    }
  }, [split]);

  const loadExample = useCallback(async () => apply(await seedExampleSplit()), [apply]);
  const importReceipt = useCallback(
    (receipt: ReceiptImport, source: string) =>
      withSplit((current) => replaceReceipt(receipt, source, current.participants)),
    [withSplit],
  );
  const saveAssignment = useCallback(
    (item: SplitItem) => withSplit((current) => saveItem(current.id, item)),
    [withSplit],
  );
  const addItem = useCallback(
    (item: { name: string; qty: number; unitPriceKop: number; discountKop: number }) =>
      withSplit((current) => addManualItem(current.id, item)),
    [withSplit],
  );
  const removeItem = useCallback(
    (itemId: string) => withSplit((current) => deleteItem(current.id, itemId)),
    [withSplit],
  );
  const addPerson = useCallback(
    (name: string) => withSplit((current) => addParticipant(current.id, name)),
    [withSplit],
  );
  const renamePerson = useCallback(
    (id: string, name: string) => withSplit((current) => renameParticipant(current.id, id, name)),
    [withSplit],
  );
  const removePerson = useCallback(
    (id: string) => withSplit((current) => deleteParticipant(current.id, id)),
    [withSplit],
  );
  const updateJar = useCallback(
    (url: string) => withSplit((current) => setJarUrl(current.id, url)),
    [withSplit],
  );

  const value = useMemo<SplitContextValue>(
    () => ({
      ready,
      split,
      result,
      error,
      loadExample,
      importReceipt,
      saveAssignment,
      addItem,
      removeItem,
      addPerson,
      renamePerson,
      removePerson,
      updateJar,
    }),
    [
      ready,
      split,
      result,
      error,
      loadExample,
      importReceipt,
      saveAssignment,
      addItem,
      removeItem,
      addPerson,
      renamePerson,
      removePerson,
      updateJar,
    ],
  );

  return <SplitContext.Provider value={value}>{children}</SplitContext.Provider>;
}

export function useSplit() {
  const value = useContext(SplitContext);
  if (!value) throw new Error('SplitProvider missing');
  return value;
}
