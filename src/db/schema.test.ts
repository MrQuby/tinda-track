/// <reference types="node" />
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, test } from 'node:test';

import type { SQLiteDatabase } from 'expo-sqlite';

import { parseCount, parsePesos, formatPesos } from '../money.ts';
import {
  getCustomer,
  listCustomers,
  listEntries,
  recordPayment,
  saveCustomer,
} from './customers.ts';
import {
  correctCount,
  formatStock,
  getProduct,
  getProductByBarcode,
  isBarcodeTaken,
  listProducts,
  pieceProfit,
  restock,
  saveProduct,
} from './products.ts';
import { bestSellersToday, lastSevenDays, todaySummary } from './reports.ts';
import { fitBudget, planRestock, restockAll } from './restock.ts';
import { addUtang, recordSale } from './sales.ts';
import { migrate } from './schema.ts';

// Runs the app's real queries on Node's SQLite through the expo-sqlite methods they use.
function openDb() {
  const node = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  return {
    execSync: (sql: string) => node.exec(sql),
    runSync: (sql: string, params: SQLInputValue[] = []) => ({
      lastInsertRowId: Number(node.prepare(sql).run(...params).lastInsertRowid),
    }),
    withTransactionSync: (task: () => void) => {
      node.exec('BEGIN');
      try {
        task();
        node.exec('COMMIT');
      } catch (error) {
        node.exec('ROLLBACK');
        throw error;
      }
    },
    getAllSync: (sql: string, params: SQLInputValue[] = []) => node.prepare(sql).all(...params),
    getFirstSync: (sql: string, params: SQLInputValue[] = []) =>
      node.prepare(sql).get(...params) ?? null,
  } as unknown as SQLiteDatabase;
}

const kopiko = {
  name: 'Kopiko',
  barcode: '4800',
  pack_cost_centavos: 10000,
  piece_price_centavos: 1000,
  pieces_per_pack: 12,
  low_stock_pieces: 5,
  photo: null,
};

let db: SQLiteDatabase;
beforeEach(() => {
  db = openDb();
  migrate(db);
  saveProduct(db, null, kopiko);
});

test('migrating again keeps the data', () => {
  migrate(db);
  assert.equal(listProducts(db, '').length, 1);
});

test('an app from before photos keeps its products and can add photos', () => {
  db.execSync('ALTER TABLE products DROP COLUMN photo; PRAGMA user_version = 1;');
  migrate(db);
  assert.equal(getProduct(db, 1)?.name, 'Kopiko');
  assert.equal(getProduct(db, 1)?.photo, null);
  saveProduct(db, 1, { ...kopiko, photo: 'product-1.jpg' });
  assert.equal(getProduct(db, 1)?.photo, 'product-1.jpg');
});

test('a saved product returns its id, so its first stock can be added', () => {
  const id = saveProduct(db, null, { ...kopiko, barcode: null });
  correctCount(db, id, 30);
  assert.equal(getProduct(db, id)?.stock, 30);
  assert.equal(saveProduct(db, id, { ...kopiko, barcode: null }), id);
});

test('profit per piece splits the pack cost', () => {
  assert.equal(pieceProfit(9800, 1200, 10), 220);
  assert.equal(pieceProfit(10000, 800, 12), -33);
});

test('restocks add up and a corrected count replaces the total', () => {
  assert.equal(getProduct(db, 1)?.stock, 0);
  restock(db, 1, 2 * 12);
  restock(db, 1, 3);
  assert.equal(getProduct(db, 1)?.stock, 27);
  correctCount(db, 1, 20);
  correctCount(db, 1, 20);
  assert.equal(getProduct(db, 1)?.stock, 20);
  const adjustments = db.getAllSync<{ pieces: number }>(
    `SELECT pieces FROM stock_movements WHERE reason = 'adjustment'`
  );
  assert.deepEqual(adjustments.map((a) => a.pieces), [-7]);
  correctCount(db, 1, 0);
  assert.equal(getProduct(db, 1)?.stock, 0);
});

test('editing changes only that product and leaves its stock alone', () => {
  saveProduct(db, null, { ...kopiko, name: 'Bear Brand', barcode: null });
  restock(db, 1, 24);
  saveProduct(db, 1, { ...kopiko, name: 'Kopiko Brown', pieces_per_pack: 10 });
  assert.equal(getProduct(db, 1)?.name, 'Kopiko Brown');
  assert.equal(getProduct(db, 1)?.stock, 24);
  assert.equal(getProduct(db, 2)?.name, 'Bear Brand');
});

test('search matches names and barcodes, and treats % as plain text', () => {
  saveProduct(db, null, { ...kopiko, name: 'Bear Brand', barcode: null });
  assert.deepEqual(listProducts(db, '').map((p) => p.name), ['Bear Brand', 'Kopiko']);
  assert.deepEqual(listProducts(db, ' kopi ').map((p) => p.name), ['Kopiko']);
  assert.deepEqual(listProducts(db, '480').map((p) => p.name), ['Kopiko']);
  assert.equal(listProducts(db, '%').length, 0);
});

test('barcodes are unique but optional', () => {
  assert.equal(isBarcodeTaken(db, '4800', null), true);
  assert.equal(isBarcodeTaken(db, '4800', 1), false);
  assert.throws(() => saveProduct(db, null, kopiko), /UNIQUE/);
  saveProduct(db, null, { ...kopiko, barcode: null });
  saveProduct(db, null, { ...kopiko, barcode: null });
});

test('the tables reject bad values', () => {
  const add = (change: object) => () =>
    saveProduct(db, null, { ...kopiko, barcode: null, ...change });
  assert.throws(add({ name: ' ' }), /CHECK/);
  assert.throws(add({ piece_price_centavos: -1 }), /CHECK/);
  assert.throws(add({ pieces_per_pack: 0 }), /CHECK/);
  assert.throws(() => restock(db, 1, 0), /CHECK/);
  assert.throws(() => restock(db, 99, 1), /FOREIGN KEY/);
});

test('typed amounts', () => {
  assert.equal(parsePesos('12.5'), 1250);
  assert.equal(parsePesos(' 12.05 '), 1205);
  assert.equal(parsePesos('0.29'), 29);
  for (const bad of ['', '-1', '1.234', '1,000', 'abc', '.', '1e3']) {
    assert.equal(parsePesos(bad), null, bad);
  }
  assert.equal(parseCount('12'), 12);
  for (const bad of ['', '-1', '1.5', 'x']) assert.equal(parseCount(bad), null, bad);
  assert.equal(formatPesos(1205), '₱12.05');
  assert.equal(formatPesos(1234550), '₱12,345.50');
  assert.equal(formatPesos(128400), '₱1,284');
  assert.equal(formatPesos(-10000), '−₱100');
});

test('stock labels', () => {
  assert.equal(formatStock(27, 12), '2 packs + 3 pcs');
  assert.equal(formatStock(12, 12), '1 pack');
  assert.equal(formatStock(1, 12), '1 pc');
  assert.equal(formatStock(5, 1), '5 pcs');
});

const nena = { name: 'Nena', contact: null, credit_limit_centavos: 50000 };
const sell = (pieces: number, customerId?: number) =>
  recordSale(
    db,
    [{ product: getProduct(db, 1)!, pieces }],
    customerId ? { customerId, dueInDays: 7 } : null
  );
const backdate = (table: string, id: number, days: number) =>
  db.runSync(`UPDATE ${table} SET created_at = datetime('now', ?) WHERE id = ?`, [
    `-${days} days`,
    id,
  ]);

test('price check finds a product by its exact barcode', () => {
  assert.equal(getProductByBarcode(db, '4800')?.name, 'Kopiko');
  assert.equal(getProductByBarcode(db, '480'), null);
});

test('a sale lowers stock and is counted in the reports', () => {
  restock(db, 1, 24);
  saveCustomer(db, null, nena);
  sell(5);
  sell(2, 1);
  assert.equal(getProduct(db, 1)?.stock, 17);
  // Cost is 10000 / 12 per piece: 4167 for five pieces and 1667 for two.
  assert.deepEqual({ ...todaySummary(db) }, { sales: 7000, profit: 7000 - 5834, utang: 2000 });
  assert.equal(getCustomer(db, 1)?.balance, 2000);
  assert.equal(listEntries(db, 1)[0].items, 'Kopiko');
  assert.equal(bestSellersToday(db)[0].pieces, 7);
  const week = lastSevenDays(db);
  assert.deepEqual(week.map((day) => day.sales), [0, 0, 0, 0, 0, 0, 7000]);
});

test('a sale that fails halfway saves nothing', () => {
  restock(db, 1, 24);
  assert.throws(() => sell(5, 99), /FOREIGN KEY/);
  const product = getProduct(db, 1)!;
  const lines = [
    { product, pieces: 1 },
    { product, pieces: 0 },
  ];
  assert.throws(() => recordSale(db, lines, null), /CHECK/);
  assert.equal(getProduct(db, 1)?.stock, 24);
  assert.equal(todaySummary(db).sales, 0);
});

test('payments settle the oldest utang first', () => {
  saveCustomer(db, null, nena);
  addUtang(db, { customerId: 1, dueInDays: 7 }, 10000);
  addUtang(db, { customerId: 1, dueInDays: 15 }, 5000);
  db.runSync("UPDATE credit_entries SET due_date = '2020-01-01' WHERE id = 1");
  assert.equal(getCustomer(db, 1)?.due_date, '2020-01-01');
  assert.equal(getCustomer(db, 1)?.overdue, 1);
  recordPayment(db, 1, 4000);
  assert.equal(getCustomer(db, 1)?.due_date, '2020-01-01');
  recordPayment(db, 1, 6000);
  assert.notEqual(getCustomer(db, 1)?.due_date, '2020-01-01');
  assert.equal(getCustomer(db, 1)?.overdue, 0);
  assert.deepEqual(listEntries(db, 1).map((e) => e.balance), [5000, 11000, 15000, 10000]);
  recordPayment(db, 1, 5000);
  assert.equal(getCustomer(db, 1)?.due_date, null);
  assert.equal(listCustomers(db)[0].balance, 0);
});

test('restock plan uses average sales and keeps to the budget', () => {
  restock(db, 1, 44);
  sell(20);
  assert.equal(planRestock(db)[0].daysLeft, 1); // 24 left at 20 a day
  backdate('sales', 1, 4);
  // 20 pieces over 5 days is 4 a day, so 24 left lasts 6 days and 28 are needed for 7.
  const [item] = planRestock(db);
  assert.equal(item.daysLeft, 6);
  assert.equal(item.packs, 1);
  assert.equal(fitBudget([item], 9999)[0].packs, 0);
  assert.equal(fitBudget([item], null)[0].packs, 1);
  restockAll(db, [item]);
  assert.equal(getProduct(db, 1)?.stock, 36);
  assert.equal(planRestock(db).length, 0);
});

test('low stock is planned even without sales', () => {
  restock(db, 1, 5);
  assert.deepEqual(
    planRestock(db).map(({ daysLeft, packs }) => ({ daysLeft, packs })),
    [{ daysLeft: null, packs: 1 }]
  );
});
