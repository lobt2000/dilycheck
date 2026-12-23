import * as SQLite from 'expo-sqlite';
import { isLeftoverDemo } from '../split/current';
import { isSeededExampleGroup } from '../split/group';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

type Migration = (db: SQLite.SQLiteDatabase) => Promise<void>;

async function metaValue(db: SQLite.SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', key);
  return row?.value ?? null;
}

/**
 * Ordered schema steps. PRAGMA user_version stores how many have run, so each runs once.
 * Append new steps; never edit or reorder one that has shipped.
 */
const migrations: Migration[] = [
  // 1. Base schema. IF NOT EXISTS / column checks keep it safe for databases created before user_version.
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS splits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        receipt_id TEXT,
        bought_at TEXT,
        total_kop INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL,
        jar_url TEXT,
        warning TEXT,
        payer_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY,
        split_id INTEGER NOT NULL REFERENCES splits(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        color TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        split_id INTEGER NOT NULL REFERENCES splits(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        qty REAL NOT NULL,
        unit_price_kop INTEGER NOT NULL,
        discount_kop INTEGER NOT NULL DEFAULT 0,
        line_total_kop INTEGER NOT NULL,
        mode TEXT NOT NULL,
        split_mode TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS item_shares (
        item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
        qty REAL NOT NULL,
        weight REAL NOT NULL,
        PRIMARY KEY (item_id, participant_id)
      );
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_participants_split ON participants(split_id, sort_order);
      CREATE INDEX IF NOT EXISTS idx_items_split ON items(split_id, sort_order);
      CREATE INDEX IF NOT EXISTS idx_item_shares_item ON item_shares(item_id);
      CREATE INDEX IF NOT EXISTS idx_item_shares_participant ON item_shares(participant_id);
    `);
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(splits)');
    if (!columns.some((column) => column.name === 'payer_id')) {
      await db.execAsync('ALTER TABLE splits ADD COLUMN payer_id TEXT');
    }
  },

  // 2. One-time cleanups that used to run on every launch inside loadActiveSplit.
  async (db) => {
    const homeReady = (await metaValue(db, 'home_ready')) === '1';
    const clearedSeeded = (await metaValue(db, 'cleared_seeded_people')) === '1';
    const activeId = Number((await metaValue(db, 'active_split_id')) ?? 0);
    const active = activeId
      ? await db.getFirstAsync<{ source: string; receipt_id: string | null }>(
          'SELECT source, receipt_id FROM splits WHERE id = ?',
          activeId,
        )
      : null;

    if (active && !homeReady && isLeftoverDemo({ source: active.source, receiptId: active.receipt_id })) {
      // An auto-seeded demo from an early build: start on the home screen instead.
      await db.runAsync('DELETE FROM app_meta WHERE key = ?', 'active_split_id');
    } else if (active && !clearedSeeded && active.source !== 'example') {
      // Early builds copied the demo people into real receipts; drop them so the group sheet asks.
      const people = await db.getAllAsync<{ name: string }>(
        'SELECT name FROM participants WHERE split_id = ? ORDER BY sort_order',
        activeId,
      );
      if (isSeededExampleGroup(people.map((person) => person.name))) {
        await db.runAsync(
          'DELETE FROM item_shares WHERE participant_id IN (SELECT id FROM participants WHERE split_id = ?)',
          activeId,
        );
        await db.runAsync("UPDATE items SET mode = 'shared', split_mode = 'equal' WHERE split_id = ?", activeId);
        await db.runAsync('DELETE FROM participants WHERE split_id = ?', activeId);
        await db.runAsync('UPDATE splits SET payer_id = NULL WHERE id = ?', activeId);
      }
    }
    await db.runAsync("DELETE FROM app_meta WHERE key IN ('home_ready', 'cleared_seeded_people')");
  },

  // 3. Tips and repayment tracking.
  async (db) => {
    await db.execAsync(`
      ALTER TABLE splits ADD COLUMN tip_percent REAL NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS debt_payments (
        split_id INTEGER NOT NULL REFERENCES splits(id) ON DELETE CASCADE,
        participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
        paid_at TEXT NOT NULL,
        PRIMARY KEY (split_id, participant_id)
      );
    `);
  },

  // 4. Saved groups.
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS saved_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS saved_group_members (
        group_id INTEGER NOT NULL REFERENCES saved_groups(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        PRIMARY KEY (group_id, sort_order)
      );
    `);
  },
];

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < migrations.length) {
    const step = migrations[version];
    await db.withExclusiveTransactionAsync(async (tx) => {
      await step(tx);
      await tx.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version += 1;
  }
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('dilycheck.db');
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrate(db);
      return db;
    })();
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}
