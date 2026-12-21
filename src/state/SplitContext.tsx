import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  activateSplit,
  addManualItem,
  addParticipant,
  createManualSplit,
  deleteItem,
  deleteParticipant,
  deleteSplit,
  listHistory,
  loadActiveSplit,
  renameParticipant,
  replaceReceipt,
  saveItem,
  seedExampleSplit,
  setJarUrl,
  setPayerId,
  type ActiveSplit,
  type HistorySplit,
} from '../db/queries';
import type { ReceiptImport } from '../import/types';
import { calculateSplit } from '../split/calculate';
import { settleSplit } from '../split/settle';
import type { Settlement, SplitItem, SplitResult } from '../split/types';

type SplitContextValue = {
  ready: boolean;
  split: ActiveSplit | null;
  result: SplitResult | null;
  settlement: Settlement | null;
  history: HistorySplit[];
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
  updatePayer: (id: string | null) => Promise<void>;
  refreshHistory: () => Promise<void>;
  openSplit: (id: number) => Promise<void>;
  removeSplit: (id: number) => Promise<void>;
};

const SplitContext = createContext<SplitContextValue | null>(null);

export function SplitProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [split, setSplit] = useState<ActiveSplit | null>(null);
  const [history, setHistory] = useState<HistorySplit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const splitRef = useRef<ActiveSplit | null>(null);
  const queueRef = useRef(Promise.resolve());

  useEffect(() => {
    splitRef.current = split;
  }, [split]);

  const apply = useCallback(async (next: ActiveSplit | null) => {
    const rows = await listHistory();
    splitRef.current = next;
    setSplit(next);
    setHistory(rows);
    setError(null);
  }, []);

  const enqueue = useCallback((task: () => Promise<void>) => {
    const run = queueRef.current.then(task, task);
    queueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const withSplit = useCallback(
    (mutate: (current: ActiveSplit) => Promise<ActiveSplit>) =>
      enqueue(async () => {
        const current = splitRef.current;
        if (!current) return;
        await apply(await mutate(current));
      }),
    [apply, enqueue],
  );

  const refreshHistory = useCallback(async () => {
    setHistory(await listHistory());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await loadActiveSplit();
        const rows = await listHistory();
        if (!cancelled) {
          splitRef.current = next;
          setSplit(next);
          setHistory(rows);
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

  const settlement = useMemo(() => {
    if (!result) return null;
    return settleSplit(result, split?.payerId ?? null);
  }, [result, split?.payerId]);

  const loadExample = useCallback(
    () =>
      enqueue(async () => {
        await apply(await seedExampleSplit());
      }),
    [apply, enqueue],
  );
  const importReceipt = useCallback(
    (receipt: ReceiptImport, source: string) =>
      enqueue(async () => {
        const current = splitRef.current;
        await apply(await replaceReceipt(receipt, source, current?.participants ?? []));
      }),
    [apply, enqueue],
  );
  const saveAssignment = useCallback(
    (item: SplitItem) => withSplit((current) => saveItem(current.id, item)),
    [withSplit],
  );
  const addItem = useCallback(
    (item: { name: string; qty: number; unitPriceKop: number; discountKop: number }) =>
      enqueue(async () => {
        const current = splitRef.current ?? (await createManualSplit());
        await apply(await addManualItem(current.id, item));
      }),
    [apply, enqueue],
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
  const updatePayer = useCallback(
    (id: string | null) => withSplit((current) => setPayerId(current.id, id)),
    [withSplit],
  );
  const openSplit = useCallback(
    (id: number) =>
      enqueue(async () => {
        try {
          await apply(await activateSplit(id));
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Чек не знайдено');
          throw err;
        }
      }),
    [apply, enqueue],
  );
  const removeSplit = useCallback(
    (id: number) =>
      enqueue(async () => {
        await apply(await deleteSplit(id));
      }),
    [apply, enqueue],
  );

  const value = useMemo<SplitContextValue>(
    () => ({
      ready,
      split,
      result,
      settlement,
      history,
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
      updatePayer,
      refreshHistory,
      openSplit,
      removeSplit,
    }),
    [
      ready,
      split,
      result,
      settlement,
      history,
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
      updatePayer,
      refreshHistory,
      openSplit,
      removeSplit,
    ],
  );

  return <SplitContext.Provider value={value}>{children}</SplitContext.Provider>;
}

export function useSplit() {
  const value = useContext(SplitContext);
  if (!value) throw new Error('SplitProvider missing');
  return value;
}
