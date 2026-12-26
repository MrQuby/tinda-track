import type { SQLiteDatabase } from 'expo-sqlite';

export function todaySummary(db: SQLiteDatabase) {
  return db.getFirstSync<{ sales: number; profit: number; utang: number }>(
    `SELECT COALESCE(SUM(i.pieces * i.piece_price_centavos), 0) AS sales,
       COALESCE(SUM(i.pieces * i.piece_price_centavos - i.line_cost_centavos), 0) AS profit,
       COALESCE(SUM(CASE WHEN s.customer_id IS NOT NULL
         THEN i.pieces * i.piece_price_centavos END), 0) AS utang
     FROM sale_items i JOIN sales s ON s.id = i.sale_id
     WHERE date(s.created_at, 'localtime') = date('now', 'localtime')`
  )!;
}

/** Sales for each of the last 7 days, today last. weekday is 0 for Sunday. */
export function lastSevenDays(db: SQLiteDatabase) {
  return db.getAllSync<{ day: string; weekday: number; sales: number }>(
    `WITH RECURSIVE days (day) AS (
       SELECT date('now', 'localtime', '-6 days')
       UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < date('now', 'localtime')
     )
     SELECT day, CAST(strftime('%w', day) AS INTEGER) AS weekday,
       COALESCE(SUM(i.pieces * i.piece_price_centavos), 0) AS sales
     FROM days
     LEFT JOIN sales s ON date(s.created_at, 'localtime') = day
     LEFT JOIN sale_items i ON i.sale_id = s.id
     GROUP BY day ORDER BY day`
  );
}

export function bestSellersToday(db: SQLiteDatabase) {
  return db.getAllSync<{ id: number; name: string; pieces: number }>(
    `SELECT p.id, p.name, SUM(i.pieces) AS pieces
     FROM sale_items i JOIN sales s ON s.id = i.sale_id JOIN products p ON p.id = i.product_id
     WHERE date(s.created_at, 'localtime') = date('now', 'localtime')
     GROUP BY p.id ORDER BY pieces DESC, p.name LIMIT 5`
  );
}
