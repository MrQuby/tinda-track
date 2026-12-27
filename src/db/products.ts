import type { SQLiteDatabase } from 'expo-sqlite';

export type ProductInput = {
  name: string;
  barcode: string | null;
  pack_cost_centavos: number;
  piece_price_centavos: number;
  pieces_per_pack: number;
  low_stock_pieces: number;
  /** A file name, see photos.ts. */
  photo: string | null;
};

export type Product = ProductInput & { id: number; stock: number };

// shortcut: synchronous queries block the screen while they run, switch to the async API if lists feel slow.
export const SELECT_PRODUCT = `
  SELECT p.*, (SELECT COALESCE(SUM(pieces), 0) FROM stock_movements WHERE product_id = p.id) AS stock
  FROM products p`;

export function listProducts(db: SQLiteDatabase, search: string) {
  const text = search.trim();
  return db.getAllSync<Product>(
    `${SELECT_PRODUCT}
     WHERE instr(lower(p.name), lower(?)) > 0 OR instr(p.barcode, ?) > 0
     ORDER BY p.name COLLATE NOCASE`,
    [text, text]
  );
}

export function getProduct(db: SQLiteDatabase, id: number) {
  return db.getFirstSync<Product>(`${SELECT_PRODUCT} WHERE p.id = ?`, [id]);
}

export function getProductByBarcode(db: SQLiteDatabase, barcode: string) {
  return db.getFirstSync<Product>(`${SELECT_PRODUCT} WHERE p.barcode = ?`, [barcode]);
}

export function isBarcodeTaken(db: SQLiteDatabase, barcode: string, exceptId: number | null) {
  return (
    db.getFirstSync('SELECT id FROM products WHERE barcode = ? AND id IS NOT ?', [
      barcode,
      exceptId,
    ]) !== null
  );
}

/** Adds or updates a product and returns its id. */
export function saveProduct(db: SQLiteDatabase, id: number | null, input: ProductInput) {
  const values = [
    input.name,
    input.barcode,
    input.pack_cost_centavos,
    input.piece_price_centavos,
    input.pieces_per_pack,
    input.low_stock_pieces,
    input.photo,
  ];
  if (id === null) {
    return db.runSync(
      `INSERT INTO products
         (name, barcode, pack_cost_centavos, piece_price_centavos, pieces_per_pack, low_stock_pieces,
          photo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      values
    ).lastInsertRowId;
  }
  db.runSync(
    `UPDATE products SET name = ?, barcode = ?, pack_cost_centavos = ?,
       piece_price_centavos = ?, pieces_per_pack = ?, low_stock_pieces = ?, photo = ?
     WHERE id = ?`,
    [...values, id]
  );
  return id;
}

/** What one piece earns, in centavos. Negative means it sells at a loss. */
export function pieceProfit(packCost: number, piecePrice: number, piecesPerPack: number) {
  return Math.round(piecePrice - packCost / piecesPerPack);
}

export function restock(db: SQLiteDatabase, productId: number, pieces: number) {
  db.runSync(`INSERT INTO stock_movements (product_id, pieces, reason) VALUES (?, ?, 'restock')`, [
    productId,
    pieces,
  ]);
}

/** Saves the difference between the counted and recorded stock, if there is one. */
export function correctCount(db: SQLiteDatabase, productId: number, counted: number) {
  db.runSync(
    `INSERT INTO stock_movements (product_id, pieces, reason)
     SELECT ?, ? - stock, 'adjustment'
     FROM (SELECT COALESCE(SUM(pieces), 0) AS stock FROM stock_movements WHERE product_id = ?)
     WHERE stock <> ?`,
    [productId, counted, productId, counted]
  );
}

export function formatStock(pieces: number, piecesPerPack: number) {
  const pcs = (n: number) => `${n} ${n === 1 ? 'pc' : 'pcs'}`;
  const packs = Math.floor(pieces / piecesPerPack);
  if (piecesPerPack === 1 || packs < 1) return pcs(pieces);
  const loose = pieces % piecesPerPack;
  return `${packs} ${packs === 1 ? 'pack' : 'packs'}${loose ? ` + ${pcs(loose)}` : ''}`;
}
