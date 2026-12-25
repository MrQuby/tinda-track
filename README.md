# TindaTrack

An offline-first inventory, sales and credit (utang) app for sari-sari stores. Capstone project.

Built with Expo (React Native), TypeScript and SQLite. All data stays on the phone.

## Status

| Step | What | Status |
| --- | --- | --- |
| 1 | Products and inventory: add, edit, search, restock by pack or piece | Done |
| 2 | Sales with tingi | Tables only |
| 3 | Utang | Tables only |
| 4 | Reports | Not started |
| 5 | Restock forecast | Not started |
| 6 | Backup and cloud sync | Not started |

**There is no backup yet.** Uninstalling the app or losing the phone loses the data. Use sample data only, never real customer records.

## Run it on an Android phone

1. Install Node.js 22.13 or later on your computer, and **Expo Go** from the Play Store on your phone.
2. Connect both to the same Wi-Fi, then run:
   ```bash
   npm install
   npx expo start --go
   ```
3. Scan the QR code with Expo Go.

If the phone can't connect, allow Node.js through Windows Firewall.

## Checks

```bash
npm test
npx tsc --noEmit
```

The tests need Node.js 24 or later.

## Database

The tables are in `src/db/schema.ts`.

| Table | Holds |
| --- | --- |
| `products` | Name, barcode, cost per pack, price per piece, pieces per pack, low-stock level |
| `stock_movements` | Every restock, sale and count correction, in pieces |
| `customers` | Name, contact, credit limit |
| `sales`, `sale_items` | Each sale, and what was sold at what price and cost |
| `credit_entries` | Every utang (positive) and payment (negative) |

- Money is stored in centavos, so there are no decimal rounding errors.
- Stock is always in pieces. A pack of 12 adds 12.
- Stock and utang balances are added up from their history, never typed over.

To change the tables after people have data, add a version 2 step in `migrate`. Don't edit version 1.
