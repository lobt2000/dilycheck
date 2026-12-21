import * as SQLite from 'expo-sqlite';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase) {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(splits)');
  if (!columns.some((column) => column.name === 'payer_id')) {
    await db.execAsync('ALTER TABLE splits ADD COLUMN payer_id TEXT');
  }
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('dilycheck.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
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
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}
