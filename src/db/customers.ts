import type { SQLiteDatabase } from 'expo-sqlite';

export type CustomerInput = {
  name: string;
  contact: string | null;
  credit_limit_centavos: number | null;
};

export type Customer = CustomerInput & {
  id: number;
  balance: number;
  due_date: string | null;
  overdue: number;
};

export type CreditEntry = {
  id: number;
  day: string;
  amount_centavos: number;
  balance: number;
  items: string | null;
};

// Payments settle the oldest utang first, so due_date is the earliest one still unpaid.
const SELECT_CUSTOMER = `
  SELECT *, COALESCE(due_date < date('now', 'localtime'), 0) AS overdue
  FROM (
    SELECT c.*,
      (SELECT COALESCE(SUM(amount_centavos), 0) FROM credit_entries WHERE customer_id = c.id)
        AS balance,
      (SELECT MIN(due_date)
       FROM (
         SELECT due_date, SUM(amount_centavos) OVER (ORDER BY id) AS charged
         FROM credit_entries WHERE customer_id = c.id AND amount_centavos > 0
       )
       WHERE charged > (
         SELECT COALESCE(-SUM(amount_centavos), 0)
         FROM credit_entries WHERE customer_id = c.id AND amount_centavos < 0
       )) AS due_date
    FROM customers c
  )`;

export function listCustomers(db: SQLiteDatabase) {
  return db.getAllSync<Customer>(
    `${SELECT_CUSTOMER}
     ORDER BY overdue DESC, balance = 0, due_date IS NULL, due_date, name COLLATE NOCASE`
  );
}

export function getCustomer(db: SQLiteDatabase, id: number) {
  return db.getFirstSync<Customer>(`${SELECT_CUSTOMER} WHERE id = ?`, [id]);
}

export function saveCustomer(db: SQLiteDatabase, id: number | null, input: CustomerInput) {
  const values = [input.name, input.contact, input.credit_limit_centavos];
  if (id === null) {
    db.runSync(
      'INSERT INTO customers (name, contact, credit_limit_centavos) VALUES (?, ?, ?)',
      values
    );
  } else {
    db.runSync(
      'UPDATE customers SET name = ?, contact = ?, credit_limit_centavos = ? WHERE id = ?',
      [...values, id]
    );
  }
}

export function recordPayment(db: SQLiteDatabase, customerId: number, centavos: number) {
  db.runSync('INSERT INTO credit_entries (customer_id, amount_centavos) VALUES (?, ?)', [
    customerId,
    -centavos,
  ]);
}

/** Every utang and payment, newest first, with the balance after each one. */
export function listEntries(db: SQLiteDatabase, customerId: number) {
  return db.getAllSync<CreditEntry>(
    `SELECT e.id, date(e.created_at, 'localtime') AS day, e.amount_centavos,
       SUM(e.amount_centavos) OVER (ORDER BY e.id) AS balance,
       (SELECT group_concat(p.name, ', ')
        FROM sale_items i JOIN products p ON p.id = i.product_id
        WHERE i.sale_id = e.sale_id) AS items
     FROM credit_entries e WHERE e.customer_id = ? ORDER BY e.id DESC`,
    [customerId]
  );
}
