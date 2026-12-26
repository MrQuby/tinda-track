import type { SQLiteDatabase } from 'expo-sqlite';

// Money is in centavos, stock is in pieces, and created_at is UTC.
// Stock is the sum of stock_movements; an utang balance is the sum of credit_entries.
const VERSION_1 = `
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  barcode TEXT UNIQUE,
  pack_cost_centavos INTEGER NOT NULL CHECK (pack_cost_centavos >= 0),
  piece_price_centavos INTEGER NOT NULL CHECK (piece_price_centavos >= 0),
  pieces_per_pack INTEGER NOT NULL DEFAULT 1 CHECK (pieces_per_pack > 0),
  low_stock_pieces INTEGER NOT NULL DEFAULT 0 CHECK (low_stock_pieces >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  contact TEXT,
  credit_limit_centavos INTEGER CHECK (credit_limit_centavos >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sales (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers (id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Price and cost are copied here so old sales keep their value when a product changes.
CREATE TABLE sale_items (
  id INTEGER PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales (id),
  product_id INTEGER NOT NULL REFERENCES products (id),
  pieces INTEGER NOT NULL CHECK (pieces > 0),
  piece_price_centavos INTEGER NOT NULL CHECK (piece_price_centavos >= 0),
  line_cost_centavos INTEGER NOT NULL CHECK (line_cost_centavos >= 0)
);
CREATE INDEX sale_items_sale ON sale_items (sale_id);

CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id),
  sale_id INTEGER REFERENCES sales (id),
  pieces INTEGER NOT NULL CHECK (pieces <> 0),
  reason TEXT NOT NULL CHECK (reason IN ('restock', 'sale', 'adjustment')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX stock_movements_product ON stock_movements (product_id, pieces);

-- Positive amounts are utang, negative amounts are payments.
CREATE TABLE credit_entries (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  sale_id INTEGER REFERENCES sales (id),
  amount_centavos INTEGER NOT NULL CHECK (amount_centavos <> 0),
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX credit_entries_customer ON credit_entries (customer_id, amount_centavos);
`;

export function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version;
  if (version === 0) {
    db.execSync(`BEGIN; ${VERSION_1} PRAGMA user_version = 1; COMMIT;`);
  }
  if (!version || version < 2) {
    db.execSync('BEGIN; ALTER TABLE products ADD COLUMN photo TEXT; PRAGMA user_version = 2; COMMIT;');
  }
}
