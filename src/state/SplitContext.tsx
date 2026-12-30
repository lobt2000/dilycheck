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
  appendReceipt,
  createManualSplit,
  deleteItem,
  deleteParticipant,
  deleteSavedGroup,
  deleteSplit,
  listHistory,
  listSavedGroups,
  readSplit,
  restoreSplit,
  saveNamedGroup,
  setDebtPaid,
  setTipPercent,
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
  type SavedGroup,
} from '../db/queries';
import { t } from '../i18n/uk';
import type { ReceiptImport } from '../import/types';
import { calculateSplit } from '../split/calculate';
import { groupSetupForNewSplit, needsGroupSetup, usablePreviousNames, type GroupSetup } from '../split/group';
import { settleSplit } from '../split/settle';
import type { Settlement, SplitItem, SplitResult } from '../split/types';
import type { ImportMode } from '../ui/importMode';

type SplitContextValue = {
  ready: boolean;
  split: ActiveSplit | null;
  result: SplitResult | null;
  settlement: Settlement | null;
  history: HistorySplit[];
  error: string | null;
  groupSetup: GroupSetup;
  savedGroups: SavedGroup[];
  /** Set for a few seconds after a delete or a combined receipt; undoDelete puts the data back. */
  undo: { message: string } | null;
  undoDelete: () => Promise<void>;
  dismissUndo: () => void;
  updateTip: (percent: number) => Promise<void>;
  markDebtPaid: (participantId: string, paid: boolean) => Promise<void>;
  saveGroupAs: (name: string, names: string[]) => Promise<void>;
  removeSavedGroup: (id: number) => Promise<void>;
  loadExample: () => Promise<void>;
  importReceipt: (receipt: ReceiptImport, source: string, mode: ImportMode) => Promise<void>;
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

function splitNeedsGroup(split: ActiveSplit): boolean {
  return needsGroupSetup({ itemCount: split.items.length, peopleCount: split.participants.length });
}

/** People to offer for the next split: the current split's group, else the most recent real one. */
async function previousGroupFor(current: ActiveSplit | null): Promise<string[]> {
  const fromCurrent = usablePreviousNames(
    current?.source,
    current?.participants.map((person) => person.name) ?? [],
  );
  return fromCurrent.length > 0 ? fromCurrent : previousPeopleNames(current?.id);
}

export function SplitProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [split, setSplit] = useState<ActiveSplit | null>(null);
  const [history, setHistory] = useState<HistorySplit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [groupSetup, setGroupSetup] = useState<GroupSetup>({ kind: 'none' });
  const [savedGroups, setSavedGroups] = useState<SavedGroup[]>([]);
  const [undo, setUndo] = useState<{ message: string; snapshot: ActiveSplit; wasActive: boolean } | null>(null);
  const splitRef = useRef<ActiveSplit | null>(null);
  const queueRef = useRef(Promise.resolve());

  useEffect(() => {
    splitRef.current = split;
  }, [split]);

  // History is only shown on the History screen, which refreshes on focus; reloading it after
  // every assignment tap would re-read every split in the database.
  const apply = useCallback(async (next: ActiveSplit | null, { history = false } = {}) => {
    const rows = history ? await listHistory() : null;
    splitRef.current = next;
    setSplit(next);
    if (rows) setHistory(rows);
    setError(null);
  }, []);

  const beginGroupSetup = useCallback((next: ActiveSplit, previousNames: string[]) => {
    if (!splitNeedsGroup(next)) {
      setGroupSetup({ kind: 'none' });
      return;
    }
    const setup = groupSetupForNewSplit(previousNames);
    setGroupSetup(setup.kind === 'choose' ? setup : { kind: 'create', canReuse: false, previousNames: [] });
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
        const [rows, groups] = await Promise.all([listHistory(), listSavedGroups()]);
        if (!cancelled) {
          splitRef.current = next;
          setSplit(next);
          setHistory(rows);
          setSavedGroups(groups);
          setError(null);
          if (next && splitNeedsGroup(next)) {
            beginGroupSetup(next, await previousPeopleNames(next.id));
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
  }, [beginGroupSetup]);

  const result = useMemo(() => {
    if (!split || split.participants.length === 0) return null;
    try {
      return calculateSplit(split.participants, split.items, split.tipPercent);
    } catch {
      return null;
    }
  }, [split]);

  const settlement = useMemo(() => {
    if (!result) return null;
    return settleSplit(result, split?.payerId ?? null, split?.paidIds ?? []);
  }, [result, split?.payerId, split?.paidIds]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  const offerUndo = useCallback((message: string, snapshot: ActiveSplit, wasActive: boolean) => {
    setUndo({ message, snapshot, wasActive });
  }, []);

  const loadExample = useCallback(
    () =>
      enqueue(async () => {
        await apply(await seedExampleSplit());
        setGroupSetup({ kind: 'none' });
      }),
    [apply, enqueue],
  );
  const importReceipt = useCallback(
    (receipt: ReceiptImport, source: string, mode: ImportMode) =>
      enqueue(async () => {
        const current = splitRef.current;
        const previous = await previousGroupFor(current);
        const appending = mode === 'append' && current != null;
        const next = appending ? await appendReceipt(current.id, receipt) : await replaceReceipt(receipt, source);
        await apply(next);
        if (appending) offerUndo(t.undoReceiptAdded, current, true);
        beginGroupSetup(next, previous);
      }),
    [apply, beginGroupSetup, enqueue, offerUndo],
  );
  const saveAssignment = useCallback(
    (item: SplitItem) => withSplit((current) => saveItem(current.id, item)),
    [withSplit],
  );
  const addItem = useCallback(
    (item: { name: string; qty: number; unitPriceKop: number; discountKop: number }) =>
      enqueue(async () => {
        const existing = splitRef.current;
        const previous = await previousGroupFor(existing);
        const current = existing ?? (await createManualSplit());
        const next = await addManualItem(current.id, item);
        await apply(next);
        if (!existing) beginGroupSetup(next, previous);
      }),
    [apply, beginGroupSetup, enqueue],
  );
  const removeItem = useCallback(
    (itemId: string) =>
      withSplit(async (current) => {
        const name = current.items.find((item) => item.id === itemId)?.name ?? '';
        const next = await deleteItem(current.id, itemId);
        offerUndo(t.undoItemDeleted(name), current, true);
        return next;
      }),
    [offerUndo, withSplit],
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
    (id: string) =>
      withSplit(async (current) => {
        const name = current.participants.find((person) => person.id === id)?.name ?? '';
        const next = await deleteParticipant(current.id, id);
        offerUndo(t.undoPersonDeleted(name), current, true);
        return next;
      }),
    [offerUndo, withSplit],
  );
  const updateJar = useCallback(
    (url: string) => withSplit((current) => setJarUrl(current.id, url)),
    [withSplit],
  );
  const updatePayer = useCallback(
    (id: string | null) => withSplit((current) => setPayerId(current.id, id)),
    [withSplit],
  );
  const updateTip = useCallback(
    (percent: number) => withSplit((current) => setTipPercent(current.id, percent)),
    [withSplit],
  );
  const markDebtPaid = useCallback(
    (participantId: string, paid: boolean) => withSplit((current) => setDebtPaid(current.id, participantId, paid)),
    [withSplit],
  );
  const saveGroupAs = useCallback(
    (name: string, names: string[]) =>
      enqueue(async () => {
        await saveNamedGroup(name, names);
        setSavedGroups(await listSavedGroups());
      }),
    [enqueue],
  );
  const removeSavedGroup = useCallback(
    (id: number) =>
      enqueue(async () => {
        await deleteSavedGroup(id);
        setSavedGroups(await listSavedGroups());
      }),
    [enqueue],
  );
  const undoDelete = useCallback(
    () =>
      enqueue(async () => {
        const pending = undo;
        if (!pending) return;
        setUndo(null);
        const { snapshot, wasActive } = pending;
        // Only switch back to the restored split if it was (or still is) the one on screen.
        const makeActive = wasActive && (splitRef.current == null || splitRef.current.id === snapshot.id);
        const restored = await restoreSplit(snapshot, makeActive);
        if (makeActive) {
          await apply(restored, { history: true });
          setGroupSetup({ kind: 'none' });
        } else {
          setHistory(await listHistory());
        }
      }),
    [apply, enqueue, undo],
  );
  const dismissUndo = useCallback(() => setUndo(null), []);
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
        const snapshot = await readSplit(id);
        const wasActive = splitRef.current?.id === id;
        const next = await deleteSplit(id);
        await apply(next, { history: true });
        offerUndo(t.undoSplitDeleted, snapshot, wasActive);
        if (next && splitNeedsGroup(next)) {
          beginGroupSetup(next, await previousPeopleNames(next.id));
        } else {
          setGroupSetup({ kind: 'none' });
        }
      }),
    [apply, beginGroupSetup, enqueue, offerUndo],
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
      savedGroups,
      undo: undo ? { message: undo.message } : null,
      undoDelete,
      dismissUndo,
      updateTip,
      markDebtPaid,
      saveGroupAs,
      removeSavedGroup,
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
      savedGroups,
      undo,
      undoDelete,
      dismissUndo,
      updateTip,
      markDebtPaid,
      saveGroupAs,
      removeSavedGroup,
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
