import type { SQLiteDatabase, SQLiteStatement } from 'expo-sqlite';
import { avatarColors } from '../theme';
import type { ReceiptImport } from '../import/types';
import {
  EXAMPLE_BOUGHT_AT,
  EXAMPLE_RECEIPT_ID,
  exampleItems,
  exampleParticipants,
} from '../split/exampleReceipt';
import type { SplitItem, SplitMode } from '../split/types';
import { getDb } from './database';

export type StoredParticipant = {
  id: string;
  name: string;
  sortOrder: number;
  color: string;
};

export type ActiveSplit = {
  id: number;
  receiptId: string | null;
  boughtAt: string | null;
  source: string;
  jarUrl: string | null;
  warning: string | null;
  participants: StoredParticipant[];
  items: SplitItem[];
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

async function readSplit(splitId: number): Promise<ActiveSplit> {
  const db = await getDb();
  const split = await db.getFirstAsync<{
    id: number;
    receipt_id: string | null;
    bought_at: string | null;
    source: string;
    jar_url: string | null;
    warning: string | null;
  }>('SELECT id, receipt_id, bought_at, source, jar_url, warning FROM splits WHERE id = ?', splitId);
  if (!split) throw new Error('Чек не знайдено');

  const [participants, items, shares] = await Promise.all([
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

  return {
    id: split.id,
    receiptId: split.receipt_id,
    boughtAt: split.bought_at,
    source: split.source,
    jarUrl: split.jar_url,
    warning: split.warning,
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

async function insertItems(db: SQLiteDatabase, splitId: number, items: SplitItem[]) {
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
              i,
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

async function replaceSplitContents(
  db: SQLiteDatabase,
  insert: () => Promise<number>,
  people: { id: string; name: string }[],
  items: SplitItem[],
) {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM item_shares; DELETE FROM items; DELETE FROM participants; DELETE FROM splits;');
    const splitId = await insert();
    await insertParticipants(db, splitId, people);
    await insertItems(db, splitId, items);
  });
}

export async function loadActiveSplit(): Promise<ActiveSplit> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM splits ORDER BY id DESC LIMIT 1');
  if (existing) return readSplit(existing.id);
  return seedExampleSplit();
}

export async function seedExampleSplit(): Promise<ActiveSplit> {
  const db = await getDb();
  const stamp = nowIso();
  let splitId = 0;
  await replaceSplitContents(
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
      splitId = Number(result.lastInsertRowId);
      return splitId;
    },
    exampleParticipants,
    exampleItems,
  );
  return readSplit(splitId);
}

export async function replaceReceipt(
  receipt: ReceiptImport,
  source: string,
  keepParticipants: StoredParticipant[],
): Promise<ActiveSplit> {
  const db = await getDb();
  const stamp = nowIso();
  const people =
    keepParticipants.length > 0
      ? keepParticipants.map((person) => ({ id: person.id, name: person.name }))
      : exampleParticipants;
  const items = receipt.items.map((item, index) => ({
    id: newId(`item-${index}`),
    name: item.name,
    qty: item.qty,
    unitPriceKop: item.unitPriceKop,
    discountKop: item.discountKop,
    lineTotalKop: item.lineTotalKop,
    mode: 'shared' as const,
    splitMode: 'equal' as const,
    shares: [],
  }));
  let splitId = 0;
  await replaceSplitContents(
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
      splitId = Number(result.lastInsertRowId);
      return splitId;
    },
    people,
    items,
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
    await db.runAsync('UPDATE splits SET updated_at = ? WHERE id = ?', nowIso(), splitId);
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
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) as n FROM items WHERE split_id = ?', splitId);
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
      count?.n ?? 0,
    );
  });
  return readSplit(splitId);
}

export async function deleteItem(splitId: number, itemId: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.runAsync('DELETE FROM items WHERE id = ?', itemId);
  return readSplit(splitId);
}

export async function addParticipant(splitId: number, name: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const count = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) as n FROM participants WHERE split_id = ?',
      splitId,
    );
    const order = count?.n ?? 0;
    await db.runAsync(
      'INSERT INTO participants (id, split_id, name, sort_order, color) VALUES (?, ?, ?, ?, ?)',
      newId('person'),
      splitId,
      name,
      order,
      avatarColors[order % avatarColors.length],
    );
  });
  return readSplit(splitId);
}

export async function renameParticipant(splitId: number, id: string, name: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.runAsync('UPDATE participants SET name = ? WHERE id = ?', name, id);
  return readSplit(splitId);
}

export async function deleteParticipant(splitId: number, id: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM item_shares WHERE participant_id = ?', id);
    await db.runAsync(
      `UPDATE items SET mode = 'shared', split_mode = 'equal'
       WHERE split_id = ? AND mode = 'selected'
         AND NOT EXISTS (SELECT 1 FROM item_shares s WHERE s.item_id = items.id)`,
      splitId,
    );
    await db.runAsync('DELETE FROM participants WHERE id = ?', id);
  });
  return readSplit(splitId);
}

export async function setJarUrl(splitId: number, jarUrl: string): Promise<ActiveSplit> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET jar_url = ?, updated_at = ? WHERE id = ?', jarUrl, nowIso(), splitId);
  return readSplit(splitId);
}
