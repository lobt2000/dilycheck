import type { SQLiteDatabase, SQLiteStatement } from 'expo-sqlite';
import { avatarColors } from '../theme';
import type { ReceiptImport } from '../import/types';
import {
  EXAMPLE_BOUGHT_AT,
  EXAMPLE_RECEIPT_ID,
  exampleItems,
  exampleParticipants,
} from '../split/exampleReceipt';
import { isRealCurrentSplit } from '../split/current';
import { isSeededExampleGroup, uniquePersonNames } from '../split/group';
import { joinReceiptIds, joinWarnings } from '../split/receiptIds';
import type { SplitItem, SplitMode } from '../split/types';
import { tipKopFor } from '../split/calculate';
import { getDb } from './database';

export type StoredParticipant = {
  id: string;
  name: string;
  sortOrder: number;
  color: string;
};

export type ActiveSplit = {
  id: number;
  title: string | null;
  receiptId: string | null;
  boughtAt: string | null;
  source: string;
  jarUrl: string | null;
  warning: string | null;
  payerId: string | null;
  /** Item total when the receipt was imported; lets the UI flag later edits. */
  receiptTotalKop: number;
  tipPercent: number;
  /** Participants who already paid the payer back. */
  paidIds: string[];
  createdAt: string;
  updatedAt: string;
  participants: StoredParticipant[];
  items: SplitItem[];
};

export type SavedGroup = {
  id: number;
  name: string;
  names: string[];
};

export type HistorySplit = {
  id: number;
  title: string | null;
  receiptId: string | null;
  boughtAt: string | null;
  createdAt: string;
  updatedAt: string;
  totalKop: number;
  payerName: string | null;
  peopleNames: string[];
  isActive: boolean;
  source: string;
};

function nowIso() {
  return new Date().toISOString();
}

function newId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function withPrepared(
  db: SQLiteDatabase,
  sql: string,
  run: (statement: SQLiteStatement) => Promise<void>,
) {
  const statement = await db.prepareAsync(sql);
  try {
    await run(statement);
  } finally {
    await statement.finalizeAsync();
  }
}

async function getMeta(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', key);
  return row?.value ?? null;
}

async function setMeta(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

async function touchSplit(db: SQLiteDatabase, splitId: number) {
  await db.runAsync('UPDATE splits SET updated_at = ? WHERE id = ?', nowIso(), splitId);
}

async function setActiveSplitId(db: SQLiteDatabase, splitId: number) {
  await setMeta(db, 'active_split_id', String(splitId));
}

async function clearActiveSplitId(db: SQLiteDatabase) {
  await db.runAsync('DELETE FROM app_meta WHERE key = ?', 'active_split_id');
}

async function itemCount(db: SQLiteDatabase, splitId: number): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) as n FROM items WHERE split_id = ?',
    splitId,
  );
  return row?.n ?? 0;
}

async function candidateFor(
  db: SQLiteDatabase,
  splitId: number,
): Promise<{ source: string; receiptId: string | null; itemCount: number } | null> {
  const split = await db.getFirstAsync<{ source: string; receipt_id: string | null }>(
    'SELECT source, receipt_id FROM splits WHERE id = ?',
    splitId,
  );
  if (!split) return null;
  return {
    source: split.source,
    receiptId: split.receipt_id,
    itemCount: await itemCount(db, splitId),
  };
}

async function readActiveSplitId(db: SQLiteDatabase): Promise<number> {
  return Number((await getMeta(db, 'active_split_id')) ?? 0);
}

/** Next sort position; COUNT(*) would reuse a position (and avatar color) after a delete. */
async function nextSortOrder(db: SQLiteDatabase, table: 'items' | 'participants', splitId: number): Promise<number> {
  const row = await db.getFirstAsync<{ n: number | null }>(
    `SELECT MAX(sort_order) + 1 as n FROM ${table} WHERE split_id = ?`,
    splitId,
  );
  return row?.n ?? 0;
}

export async function readSplit(splitId: number): Promise<ActiveSplit> {
  const db = await getDb();
  const split = await db.getFirstAsync<{
    id: number;
    title: string | null;
    receipt_id: string | null;
    bought_at: string | null;
    source: string;
    jar_url: string | null;
    warning: string | null;
    payer_id: string | null;
    total_kop: number;
    tip_percent: number;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT id, title, receipt_id, bought_at, source, jar_url, warning, payer_id, total_kop, tip_percent,
            created_at, updated_at
     FROM splits WHERE id = ?`,
    splitId,
  );
  if (!split) throw new Error('Чек не знайдено');

  const [participants, items, shares, payments] = await Promise.all([
    db.getAllAsync<{
      id: string;
      name: string;
      sort_order: number;
      color: string;
    }>('SELECT id, name, sort_order, color FROM participants WHERE split_id = ? ORDER BY sort_order', splitId),
    db.getAllAsync<{
      id: string;
      name: string;
      qty: number;
      unit_price_kop: number;
      discount_kop: number;
      line_total_kop: number;
      mode: 'shared' | 'selected';
      split_mode: SplitMode;
    }>(
      `SELECT id, name, qty, unit_price_kop, discount_kop, line_total_kop, mode, split_mode
       FROM items WHERE split_id = ? ORDER BY sort_order`,
      splitId,
    ),
    db.getAllAsync<{
      item_id: string;
      participant_id: string;
      qty: number;
      weight: number;
    }>(
      `SELECT s.item_id, s.participant_id, s.qty, s.weight FROM item_shares s
       JOIN items i ON i.id = s.item_id
       WHERE i.split_id = ?`,
      splitId,
    ),
    db.getAllAsync<{ participant_id: string }>('SELECT participant_id FROM debt_payments WHERE split_id = ?', splitId),
  ]);

  const sharesByItem = new Map<string, SplitItem['shares']>();
  for (const share of shares) {
    const list = sharesByItem.get(share.item_id);
    const next = {
      participantId: share.participant_id,
      qty: share.qty,
      weight: share.weight,
    };
    if (list) list.push(next);
    else sharesByItem.set(share.item_id, [next]);
  }

  const payerId =
    split.payer_id && participants.some((person) => person.id === split.payer_id) ? split.payer_id : null;

  return {
    id: split.id,
    title: split.title,
    receiptId: split.receipt_id,
    boughtAt: split.bought_at,
    source: split.source,
    jarUrl: split.jar_url,
    warning: split.warning,
    payerId,
    receiptTotalKop: split.total_kop,
    tipPercent: split.tip_percent,
    paidIds: payments.map((row) => row.participant_id),
    createdAt: split.created_at,
    updatedAt: split.updated_at,
    participants: participants.map((row) => ({
      id: row.id,
      name: row.name,
      sortOrder: row.sort_order,
      color: row.color,
    })),
    items: items.map((row) => ({
      id: row.id,
      name: row.name,
      qty: row.qty,
      unitPriceKop: row.unit_price_kop,
      discountKop: row.discount_kop,
      lineTotalKop: row.line_total_kop,
      mode: row.mode,
      splitMode: row.split_mode,
      shares: sharesByItem.get(row.id) ?? [],
    })),
  };
}

async function insertParticipants(
  db: SQLiteDatabase,
  splitId: number,
  people: { id: string; name: string }[],
) {
  await withPrepared(
    db,
    'INSERT INTO participants (id, split_id, name, sort_order, color) VALUES (?, ?, ?, ?, ?)',
    async (statement) => {
      for (let i = 0; i < people.length; i += 1) {
        await statement.executeAsync([
          people[i].id,
          splitId,
          people[i].name,
          i,
          avatarColors[i % avatarColors.length],
        ]);
      }
    },
  );
}

async function insertItems(db: SQLiteDatabase, splitId: number, items: SplitItem[], firstOrder = 0) {
  await withPrepared(
    db,
    `INSERT INTO items
      (id, split_id, name, qty, unit_price_kop, discount_kop, line_total_kop, mode, split_mode, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    async (itemStatement) => {
      await withPrepared(
        db,
        'INSERT INTO item_shares (item_id, participant_id, qty, weight) VALUES (?, ?, ?, ?)',
        async (shareStatement) => {
          for (let i = 0; i < items.length; i += 1) {
            const item = items[i];
            await itemStatement.executeAsync([
              item.id,
              splitId,
              item.name,
              item.qty,
              item.unitPriceKop,
              item.discountKop,
              item.lineTotalKop,
              item.mode,
              item.splitMode,
              firstOrder + i,
            ]);
            for (const share of item.shares) {
              await shareStatement.executeAsync([item.id, share.participantId, share.qty, share.weight]);
            }
          }
        },
      );
    },
  );
}

async function insertSplitContents(
  db: SQLiteDatabase,
  insert: () => Promise<number>,
  people: { id: string; name: string }[],
  items: SplitItem[],
) {
  let splitId = 0;
  await db.withTransactionAsync(async () => {
    splitId = await insert();
    await insertParticipants(db, splitId, people);
    await insertItems(db, splitId, items);
    await setActiveSplitId(db, splitId);
  });
  return splitId;
}

export async function loadActiveSplit(): Promise<ActiveSplit | null> {
  const db = await getDb();
  const activeId = await readActiveSplitId(db);
  if (!activeId) return null;
  if (!isRealCurrentSplit(await candidateFor(db, activeId))) {
    await clearActiveSplitId(db);
    return null;
  }
  return readSplit(activeId);
}

export async function seedExampleSplit(): Promise<ActiveSplit> {
  const db = await getDb();
  const stamp = nowIso();
  const idMap = new Map(exampleParticipants.map((person) => [person.id, newId('person')]));
  const people = exampleParticipants.map((person) => ({
    id: idMap.get(person.id) ?? newId('person'),
    name: person.name,
  }));
  const items = exampleItems.map((item, index) => ({
    ...item,
    id: newId(`item-${index}`),
    shares: item.shares.map((share) => ({
      ...share,
      participantId: idMap.get(share.participantId) ?? share.participantId,
    })),
  }));
  const splitId = await insertSplitContents(
    db,
    async () => {
      const result = await db.runAsync(
        `INSERT INTO splits (title, receipt_id, bought_at, total_kop, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        'Приклад',
        EXAMPLE_RECEIPT_ID,
        EXAMPLE_BOUGHT_AT,
        exampleItems.reduce((sum, item) => sum + item.lineTotalKop, 0),
        'example',
        stamp,
        stamp,
      );
      return Number(result.lastInsertRowId);
    },
    people,
    items,
  );
  return readSplit(splitId);
}

function importedItems(receipt: ReceiptImport): SplitItem[] {
  return receipt.items.map((item, index) => ({
    id: newId(`item-${index}`),
    name: item.name,
    qty: item.qty,
    unitPriceKop: item.unitPriceKop,
    discountKop: item.discountKop,
    lineTotalKop: item.lineTotalKop,
    mode: 'shared',
    splitMode: 'equal',
    shares: [],
  }));
}

/** Stores an imported receipt as a new active split without people; the group sheet asks for them. */
export async function replaceReceipt(receipt: ReceiptImport, source: string): Promise<ActiveSplit> {
  const db = await getDb();
  const stamp = nowIso();
  const items = importedItems(receipt);
  const splitId = await insertSplitContents(
    db,
    async () => {
      const result = await db.runAsync(
        `INSERT INTO splits (title, receipt_id, bought_at, total_kop, source, warning, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        receipt.receiptId ?? 'Чек',
        receipt.receiptId,
        receipt.boughtAt,
        receipt.totalKop,
        source,
        receipt.warning,
        stamp,
        stamp,
      );
      return Number(result.lastInsertRowId);
    },
    [],
    items,
  );
  return readSplit(splitId);
}

/** Adds an imported receipt to an existing split, keeping its people, payer and assignments. */
export async function appendReceipt(splitId: number, receipt: ReceiptImport): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const split = await db.getFirstAsync<{ receipt_id: string | null; warning: string | null }>(
      'SELECT receipt_id, warning FROM splits WHERE id = ?',
      splitId,
    );
    if (!split) throw new Error('Чек не знайдено');
    await insertItems(db, splitId, importedItems(receipt), await nextSortOrder(db, 'items', splitId));
    // Debts grow with the new items, so earlier "paid back" marks no longer cover them.
    await db.runAsync('DELETE FROM debt_payments WHERE split_id = ?', splitId);
    await db.runAsync(
      `UPDATE splits SET receipt_id = ?, warning = ?, bought_at = COALESCE(bought_at, ?),
              total_kop = total_kop + ?, updated_at = ?
       WHERE id = ?`,
      joinReceiptIds(split.receipt_id, receipt.receiptId),
      joinWarnings(split.warning, receipt.warning),
      receipt.boughtAt,
      receipt.totalKop,
      nowIso(),
      splitId,
    );
  });
  return readSplit(splitId);
}

export async function listHistory(): Promise<HistorySplit[]> {
  const db = await getDb();
  const activeId = await readActiveSplitId(db);
  const [splits, people, totals] = await Promise.all([
    db.getAllAsync<{
      id: number;
      title: string | null;
      receipt_id: string | null;
      bought_at: string | null;
      created_at: string;
      updated_at: string;
      payer_id: string | null;
      tip_percent: number;
      source: string;
    }>(
      `SELECT id, title, receipt_id, bought_at, created_at, updated_at, payer_id, tip_percent, source
       FROM splits ORDER BY updated_at DESC, id DESC`,
    ),
    db.getAllAsync<{ split_id: number; name: string; id: string }>(
      'SELECT split_id, id, name FROM participants ORDER BY split_id, sort_order',
    ),
    db.getAllAsync<{ split_id: number; total_kop: number }>(
      'SELECT split_id, COALESCE(SUM(line_total_kop), 0) as total_kop FROM items GROUP BY split_id',
    ),
  ]);

  const peopleBySplit = new Map<number, { id: string; name: string }[]>();
  for (const person of people) {
    const list = peopleBySplit.get(person.split_id);
    const next = { id: person.id, name: person.name };
    if (list) list.push(next);
    else peopleBySplit.set(person.split_id, [next]);
  }
  const totalBySplit = new Map(totals.map((row) => [row.split_id, row.total_kop]));

  return splits.map((split) => {
    const members = peopleBySplit.get(split.id) ?? [];
    const payer = members.find((person) => person.id === split.payer_id);
    const itemsKop = totalBySplit.get(split.id) ?? 0;
    return {
      id: split.id,
      title: split.title,
      receiptId: split.receipt_id,
      boughtAt: split.bought_at,
      createdAt: split.created_at,
      updatedAt: split.updated_at,
      totalKop: itemsKop + tipKopFor(itemsKop, split.tip_percent),
      payerName: payer?.name ?? null,
      peopleNames: members.map((person) => person.name),
      isActive: split.id === activeId,
      source: split.source,
    };
  });
}

export async function activateSplit(splitId: number): Promise<ActiveSplit> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM splits WHERE id = ?', splitId);
  if (!existing) throw new Error('Чек не знайдено');
  await setActiveSplitId(db, splitId);
  return readSplit(splitId);
}

export async function deleteSplit(splitId: number): Promise<ActiveSplit | null> {
  const db = await getDb();
  const activeId = await readActiveSplitId(db);
  await db.runAsync('DELETE FROM splits WHERE id = ?', splitId);
  if (splitId !== activeId) {
    return loadActiveSplit();
  }
  const next = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM splits ORDER BY updated_at DESC, id DESC LIMIT 1',
  );
  if (next) {
    const candidate = await candidateFor(db, next.id);
    if (isRealCurrentSplit(candidate)) {
      await setActiveSplitId(db, next.id);
      return readSplit(next.id);
    }
  }
  await clearActiveSplitId(db);
  return null;
}

export async function createManualSplit(): Promise<ActiveSplit> {
  const db = await getDb();
  const stamp = nowIso();
  const splitId = await insertSplitContents(
    db,
    async () => {
      const result = await db.runAsync(
        `INSERT INTO splits (title, total_kop, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        'Чек',
        0,
        'manual',
        stamp,
        stamp,
      );
      return Number(result.lastInsertRowId);
    },
    [],
    [],
  );
  return readSplit(splitId);
}

export async function setPayerId(splitId: number, payerId: string | null): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    // Repayments were made to the old payer; they no longer apply.
    await db.runAsync('DELETE FROM debt_payments WHERE split_id = ?', splitId);
    await db.runAsync('UPDATE splits SET payer_id = ?, updated_at = ? WHERE id = ?', payerId, nowIso(), splitId);
  });
  return readSplit(splitId);
}

export async function setDebtPaid(splitId: number, participantId: string, paid: boolean): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    if (paid) {
      await db.runAsync(
        'INSERT OR IGNORE INTO debt_payments (split_id, participant_id, paid_at) VALUES (?, ?, ?)',
        splitId,
        participantId,
        nowIso(),
      );
    } else {
      await db.runAsync('DELETE FROM debt_payments WHERE split_id = ? AND participant_id = ?', splitId, participantId);
    }
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function setTipPercent(splitId: number, tipPercent: number): Promise<ActiveSplit> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE splits SET tip_percent = ?, updated_at = ? WHERE id = ?',
    Math.max(0, tipPercent),
    nowIso(),
    splitId,
  );
  return readSplit(splitId);
}

export async function saveItem(splitId: number, item: SplitItem): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET name = ?, qty = ?, unit_price_kop = ?, discount_kop = ?, line_total_kop = ?, mode = ?, split_mode = ?
       WHERE id = ?`,
      item.name,
      item.qty,
      item.unitPriceKop,
      item.discountKop,
      item.lineTotalKop,
      item.mode,
      item.splitMode,
      item.id,
    );
    await db.runAsync('DELETE FROM item_shares WHERE item_id = ?', item.id);
    if (item.shares.length > 0) {
      await withPrepared(
        db,
        'INSERT INTO item_shares (item_id, participant_id, qty, weight) VALUES (?, ?, ?, ?)',
        async (statement) => {
          for (const share of item.shares) {
            await statement.executeAsync([item.id, share.participantId, share.qty, share.weight]);
          }
        },
      );
    }
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function addManualItem(
  splitId: number,
  item: { name: string; qty: number; unitPriceKop: number; discountKop: number },
): Promise<ActiveSplit> {
  const db = await getDb();
  const lineTotalKop = Math.round(item.qty * item.unitPriceKop) - item.discountKop;
  await db.withTransactionAsync(async () => {
    const order = await nextSortOrder(db, 'items', splitId);
    await db.runAsync(
      `INSERT INTO items
        (id, split_id, name, qty, unit_price_kop, discount_kop, line_total_kop, mode, split_mode, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'shared', 'equal', ?)`,
      newId('item'),
      splitId,
      item.name,
      item.qty,
      item.unitPriceKop,
      item.discountKop,
      lineTotalKop,
      order,
    );
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function deleteItem(splitId: number, itemId: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM items WHERE id = ?', itemId);
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function previousPeopleNames(excludeSplitId?: number): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; source: string; name: string }>(
    `SELECT s.id, s.source, p.name
     FROM splits s
     JOIN participants p ON p.split_id = s.id
     WHERE (? IS NULL OR s.id != ?)
     ORDER BY s.updated_at DESC, s.id DESC, p.sort_order`,
    excludeSplitId ?? null,
    excludeSplitId ?? null,
  );

  let currentId: number | null = null;
  let source = '';
  let names: string[] = [];
  const take = () => source !== 'example' && names.length > 0 && !isSeededExampleGroup(names);

  for (const row of rows) {
    if (currentId !== row.id) {
      if (currentId != null && take()) return names;
      currentId = row.id;
      source = row.source;
      names = [];
    }
    names.push(row.name);
  }
  return take() ? names : [];
}

export async function replaceParticipants(splitId: number, names: string[]): Promise<ActiveSplit> {
  const db = await getDb();
  const people = uniquePersonNames(names).map((name) => ({ id: newId('person'), name }));
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM item_shares WHERE participant_id IN (SELECT id FROM participants WHERE split_id = ?)',
      splitId,
    );
    await db.runAsync(
      `UPDATE items SET mode = 'shared', split_mode = 'equal'
       WHERE split_id = ?`,
      splitId,
    );
    await db.runAsync('DELETE FROM debt_payments WHERE split_id = ?', splitId);
    await db.runAsync('DELETE FROM participants WHERE split_id = ?', splitId);
    await db.runAsync('UPDATE splits SET payer_id = NULL, updated_at = ? WHERE id = ?', nowIso(), splitId);
    await insertParticipants(db, splitId, people);
  });
  return readSplit(splitId);
}

export async function addParticipant(splitId: number, name: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const order = await nextSortOrder(db, 'participants', splitId);
    await db.runAsync(
      'INSERT INTO participants (id, split_id, name, sort_order, color) VALUES (?, ?, ?, ?, ?)',
      newId('person'),
      splitId,
      name,
      order,
      avatarColors[order % avatarColors.length],
    );
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function renameParticipant(splitId: number, id: string, name: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE participants SET name = ? WHERE id = ?', name, id);
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function deleteParticipant(splitId: number, id: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM item_shares WHERE participant_id = ?', id);
    // People left with zero pieces cannot carry the item; without them it goes back to everyone below.
    await db.runAsync(
      `DELETE FROM item_shares WHERE qty <= 0
         AND item_id IN (SELECT id FROM items WHERE split_id = ? AND split_mode = 'quantity')`,
      splitId,
    );
    await db.runAsync(
      `UPDATE items SET mode = 'shared', split_mode = 'equal'
       WHERE split_id = ? AND mode = 'selected'
         AND NOT EXISTS (SELECT 1 FROM item_shares s WHERE s.item_id = items.id)`,
      splitId,
    );
    await db.runAsync('DELETE FROM debt_payments WHERE participant_id = ?', id);
    await db.runAsync('DELETE FROM participants WHERE id = ?', id);
    const wasPayer = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM splits WHERE id = ? AND payer_id = ?',
      splitId,
      id,
    );
    if (wasPayer) {
      await db.runAsync('DELETE FROM debt_payments WHERE split_id = ?', splitId);
      await db.runAsync('UPDATE splits SET payer_id = NULL WHERE id = ?', splitId);
    }
    await touchSplit(db, splitId);
  });
  return readSplit(splitId);
}

export async function setJarUrl(splitId: number, jarUrl: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET jar_url = ?, updated_at = ? WHERE id = ?', jarUrl, nowIso(), splitId);
  return readSplit(splitId);
}

/**
 * Puts a split back exactly as it was in `snapshot` (same ids, colors, order, payer, payments).
 * Used to undo deleting a person, an item or the whole split.
 */
export async function restoreSplit(snapshot: ActiveSplit, makeActive: boolean): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM splits WHERE id = ?', snapshot.id);
    await db.runAsync(
      `INSERT INTO splits
        (id, title, receipt_id, bought_at, total_kop, source, jar_url, warning, payer_id, tip_percent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      snapshot.id,
      snapshot.title,
      snapshot.receiptId,
      snapshot.boughtAt,
      snapshot.receiptTotalKop,
      snapshot.source,
      snapshot.jarUrl,
      snapshot.warning,
      snapshot.payerId,
      snapshot.tipPercent,
      snapshot.createdAt,
      nowIso(),
    );
    await withPrepared(
      db,
      'INSERT INTO participants (id, split_id, name, sort_order, color) VALUES (?, ?, ?, ?, ?)',
      async (statement) => {
        for (const person of snapshot.participants) {
          await statement.executeAsync([person.id, snapshot.id, person.name, person.sortOrder, person.color]);
        }
      },
    );
    await insertItems(db, snapshot.id, snapshot.items);
    for (const participantId of snapshot.paidIds) {
      await db.runAsync(
        'INSERT INTO debt_payments (split_id, participant_id, paid_at) VALUES (?, ?, ?)',
        snapshot.id,
        participantId,
        nowIso(),
      );
    }
    if (makeActive) await setActiveSplitId(db, snapshot.id);
  });
  return readSplit(snapshot.id);
}

export async function listSavedGroups(): Promise<SavedGroup[]> {
  const db = await getDb();
  const [groups, members] = await Promise.all([
    db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM saved_groups ORDER BY name COLLATE NOCASE'),
    db.getAllAsync<{ group_id: number; name: string }>(
      'SELECT group_id, name FROM saved_group_members ORDER BY group_id, sort_order',
    ),
  ]);
  const namesByGroup = new Map<number, string[]>();
  for (const member of members) {
    const list = namesByGroup.get(member.group_id);
    if (list) list.push(member.name);
    else namesByGroup.set(member.group_id, [member.name]);
  }
  return groups.map((group) => ({ id: group.id, name: group.name, names: namesByGroup.get(group.id) ?? [] }));
}

/** Saves a named group, replacing an existing group with the same name. */
export async function saveNamedGroup(name: string, names: string[]): Promise<void> {
  const db = await getDb();
  const title = name.trim();
  const people = uniquePersonNames(names);
  if (!title || people.length === 0) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM saved_groups WHERE name = ? COLLATE NOCASE', title);
    const result = await db.runAsync('INSERT INTO saved_groups (name, created_at) VALUES (?, ?)', title, nowIso());
    const groupId = Number(result.lastInsertRowId);
    for (let i = 0; i < people.length; i += 1) {
      await db.runAsync(
        'INSERT INTO saved_group_members (group_id, name, sort_order) VALUES (?, ?, ?)',
        groupId,
        people[i],
        i,
      );
    }
  });
}

export async function deleteSavedGroup(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM saved_groups WHERE id = ?', id);
}
