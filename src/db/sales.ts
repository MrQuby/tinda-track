import type { SQLiteDatabase } from 'expo-sqlite';

import type { Product } from './products.ts';

export type CartLine = { product: Product; pieces: number };
export type Credit = { customerId: number; dueInDays: number | null };

export function cartTotal(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.pieces * line.product.piece_price_centavos, 0);
}

/** Saves the sale, takes the pieces out of stock and, for utang, charges the customer. */
export function recordSale(db: SQLiteDatabase, lines: CartLine[], credit: Credit | null) {
  db.withTransactionSync(() => {
    const saleId = db.runSync('INSERT INTO sales (customer_id) VALUES (?)', [
      credit?.customerId ?? null,
    ]).lastInsertRowId;
    for (const { product, pieces } of lines) {
      db.runSync(
        `INSERT INTO sale_items (sale_id, product_id, pieces, piece_price_centavos, line_cost_centavos)
         VALUES (?, ?, ?, ?, ?)`,
        [
          saleId,
          product.id,
          pieces,
          product.piece_price_centavos,
          Math.round((product.pack_cost_centavos * pieces) / product.pieces_per_pack),
        ]
      );
      db.runSync(
        `INSERT INTO stock_movements (product_id, sale_id, pieces, reason) VALUES (?, ?, ?, 'sale')`,
        [product.id, saleId, -pieces]
      );
    }
    const total = cartTotal(lines);
    if (credit && total > 0) addUtang(db, credit, total, saleId);
  });
}

export function addUtang(
  db: SQLiteDatabase,
  { customerId, dueInDays }: Credit,
  centavos: number,
  saleId: number | null = null
) {
  db.runSync(
    `INSERT INTO credit_entries (customer_id, sale_id, amount_centavos, due_date)
     VALUES (?, ?, ?, date('now', 'localtime', ?))`,
    [customerId, saleId, centavos, dueInDays === null ? null : `+${dueInDays} days`]
  );
}
