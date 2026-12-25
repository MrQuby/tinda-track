/// <reference types="node" />
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, test } from 'node:test';

import type { SQLiteDatabase } from 'expo-sqlite';

import { parseCount, parsePesos, formatPesos } from '../money.ts';
import {
  correctCount,
  formatStock,
  getProduct,
  isBarcodeTaken,
  listProducts,
  restock,
  saveProduct,
} from './products.ts';
import { migrate } from './schema.ts';

// Runs the app's real queries on Node's SQLite through the four expo-sqlite methods they use.
function openDb() {
  const node = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  return {
    execSync: (sql: string) => node.exec(sql),
    runSync: (sql: string, params: SQLInputValue[] = []) => node.prepare(sql).run(...params),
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
});

test('stock labels', () => {
  assert.equal(formatStock(27, 12), '2 packs + 3 pcs');
  assert.equal(formatStock(12, 12), '1 pack');
  assert.equal(formatStock(1, 12), '1 pc');
  assert.equal(formatStock(5, 1), '5 pcs');
});
