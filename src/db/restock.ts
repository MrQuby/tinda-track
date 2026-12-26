import type { SQLiteDatabase } from 'expo-sqlite';

import { SELECT_PRODUCT, restock, type Product } from './products.ts';

const DAYS_TO_COVER = 7;

export type RestockItem = {
  product: Product;
  /** Whole days until it runs out, or null when nothing sold recently. */
  daysLeft: number | null;
  packs: number;
};

/**
 * Products that won't last 7 days or are at their low-stock level, most urgent first.
 * Daily sales are a moving average of the last 14 days, or fewer for a newly sold product.
 */
export function planRestock(db: SQLiteDatabase): RestockItem[] {
  const rows = db.getAllSync<Product & { sold: number; days: number | null }>(
    `SELECT p.*,
       (SELECT COALESCE(SUM(i.pieces), 0) FROM sale_items i JOIN sales s ON s.id = i.sale_id
        WHERE i.product_id = p.id
          AND date(s.created_at, 'localtime') > date('now', 'localtime', '-14 days')) AS sold,
       (SELECT MIN(14, julianday(date('now', 'localtime'))
          - julianday(date(MIN(s.created_at), 'localtime')) + 1)
        FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE i.product_id = p.id) AS days
     FROM (${SELECT_PRODUCT}) p`
  );
  return rows
    .map(({ sold, days, ...product }) => {
      const perDay = sold / Math.max(days ?? 1, 1);
      const stock = product.stock;
      const target = Math.max(perDay * DAYS_TO_COVER, product.low_stock_pieces + 1);
      return {
        product,
        daysLeft: perDay > 0 ? Math.max(0, Math.floor(stock / perDay)) : null,
        packs:
          stock < perDay * DAYS_TO_COVER || stock <= product.low_stock_pieces
            ? Math.ceil((target - stock) / product.pieces_per_pack)
            : 0,
      };
    })
    .filter((item) => item.packs > 0)
    .sort(
      (a, b) =>
        Number(b.product.stock <= 0) - Number(a.product.stock <= 0) ||
        (a.daysLeft ?? DAYS_TO_COVER) - (b.daysLeft ?? DAYS_TO_COVER)
    );
}

/** Goes down the list and cuts packs so the total stays within the budget. */
export function fitBudget(items: RestockItem[], budget: number | null) {
  let left = budget ?? Infinity;
  return items.map((item) => {
    const cost = item.product.pack_cost_centavos;
    const packs = cost === 0 ? item.packs : Math.min(item.packs, Math.floor(left / cost));
    left -= packs * cost;
    return { ...item, packs, wanted: item.packs };
  });
}

export function restockAll(db: SQLiteDatabase, items: RestockItem[]) {
  db.withTransactionSync(() => {
    for (const { product, packs } of items) {
      if (packs > 0) restock(db, product.id, packs * product.pieces_per_pack);
    }
  });
}
