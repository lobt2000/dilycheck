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
  previousPeopleNames,
  renameParticipant,
  replaceParticipants,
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
import { groupSetupForNewSplit, needsGroupSetup, usablePreviousNames, type GroupSetup } from '../split/group';
import { settleSplit } from '../split/settle';
import type { Settlement, SplitItem, SplitResult } from '../split/types';

type SplitContextValue = {
  ready: boolean;
  split: ActiveSplit | null;
  result: SplitResult | null;
  settlement: Settlement | null;
  history: HistorySplit[];
  error: string | null;
  groupSetup: GroupSetup;
  loadExample: () => Promise<void>;
  importReceipt: (receipt: ReceiptImport, source: string) => Promise<void>;
  reusePreviousGroup: () => Promise<void>;
  saveGroup: (names: string[]) => Promise<void>;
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
  const [groupSetup, setGroupSetup] = useState<GroupSetup>({ kind: 'none' });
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

  const beginGroupSetup = useCallback((next: ActiveSplit, previousNames: string[]) => {
    if (!needsGroupSetup({ itemCount: next.items.length, peopleCount: next.participants.length })) {
      setGroupSetup({ kind: 'none' });
      return;
    }
    const setup = groupSetupForNewSplit(previousNames);
    if (setup.kind === 'choose') {
      setGroupSetup(setup);
      return;
    }
    setGroupSetup({ kind: 'create', canReuse: false, previousNames: [] });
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
          if (next && needsGroupSetup({ itemCount: next.items.length, peopleCount: next.participants.length })) {
            const previous = await previousPeopleNames(next.id);
            const setup = groupSetupForNewSplit(previous);
            setGroupSetup(
              setup.kind === 'choose'
                ? setup
                : { kind: 'create', canReuse: false, previousNames: [] },
            );
          }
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
        setGroupSetup({ kind: 'none' });
      }),
    [apply, enqueue],
  );
  const importReceipt = useCallback(
    (receipt: ReceiptImport, source: string) =>
      enqueue(async () => {
        const current = splitRef.current;
        const fromCurrent = usablePreviousNames(
          current?.source,
          current?.participants.map((person) => person.name) ?? [],
        );
        const previous = fromCurrent.length > 0 ? fromCurrent : await previousPeopleNames(current?.id);
        const next = await replaceReceipt(receipt, source, []);
        await apply(next);
        beginGroupSetup(next, previous);
      }),
    [apply, beginGroupSetup, enqueue],
  );
  const saveAssignment = useCallback(
    (item: SplitItem) => withSplit((current) => saveItem(current.id, item)),
    [withSplit],
  );
  const addItem = useCallback(
    (item: { name: string; qty: number; unitPriceKop: number; discountKop: number }) =>
      enqueue(async () => {
        const existing = splitRef.current;
        const fromCurrent = usablePreviousNames(
          existing?.source,
          existing?.participants.map((person) => person.name) ?? [],
        );
        const previous = fromCurrent.length > 0 ? fromCurrent : await previousPeopleNames(existing?.id);
        const current = existing ?? (await createManualSplit());
        const next = await addManualItem(current.id, item);
        await apply(next);
        if (!existing) beginGroupSetup(next, previous);
      }),
    [apply, beginGroupSetup, enqueue],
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
          const next = await activateSplit(id);
          await apply(next);
          setGroupSetup({ kind: 'none' });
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
        const next = await deleteSplit(id);
        await apply(next);
        if (next && needsGroupSetup({ itemCount: next.items.length, peopleCount: next.participants.length })) {
          const previous = await previousPeopleNames(next.id);
          const setup = groupSetupForNewSplit(previous);
          setGroupSetup(
            setup.kind === 'choose' ? setup : { kind: 'create', canReuse: false, previousNames: [] },
          );
        } else {
          setGroupSetup({ kind: 'none' });
        }
      }),
    [apply, enqueue],
  );
  const reusePreviousGroup = useCallback(
    () =>
      withSplit(async (current) => {
        const names = groupSetup.kind === 'choose' || groupSetup.kind === 'create' ? groupSetup.previousNames : [];
        const next = await replaceParticipants(current.id, names);
        setGroupSetup({ kind: 'none' });
        return next;
      }),
    [groupSetup, withSplit],
  );
  const saveGroup = useCallback(
    (names: string[]) =>
      withSplit(async (current) => {
        const next = await replaceParticipants(current.id, names);
        setGroupSetup({ kind: 'none' });
        return next;
      }),
    [withSplit],
  );

  const value = useMemo<SplitContextValue>(
    () => ({
      ready,
      split,
      result,
      settlement,
      history,
      error,
      groupSetup,
      loadExample,
      importReceipt,
      reusePreviousGroup,
      saveGroup,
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
      groupSetup,
      loadExample,
      importReceipt,
      reusePreviousGroup,
      saveGroup,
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
