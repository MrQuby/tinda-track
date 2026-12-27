import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';

import { getProduct } from '@/db/products';
import type { CartLine } from '@/db/sales';

type Pieces = Record<number, number>;
type Cart = {
  pieces: Pieces;
  change: (productId: number, pieces: number) => void;
  /** Empties the sale. The message shows on Sell until the next sale starts. */
  clear: (message?: string) => void;
  message?: string;
};

const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [pieces, setPieces] = useState<Pieces>({});
  const [message, setMessage] = useState<string>();
  const cart: Cart = {
    pieces,
    message,
    change: (id, change) => {
      setPieces((now) => ({ ...now, [id]: (now[id] ?? 0) + change }));
      setMessage(undefined);
    },
    clear: (text) => {
      setPieces({});
      setMessage(text);
    },
  };
  return <CartContext value={cart}>{children}</CartContext>;
}

function loadLines(db: SQLiteDatabase, pieces: Pieces): CartLine[] {
  return Object.entries(pieces).flatMap(([id, count]) => {
    const product = count > 0 && getProduct(db, Number(id));
    return product ? [{ product, pieces: count }] : [];
  });
}

export function useCart() {
  const cart = use(CartContext);
  if (!cart) throw new Error('useCart needs a CartProvider');
  const { pieces } = cart;
  const db = useSQLiteContext();
  const [lines, setLines] = useState(() => loadLines(db, pieces));
  // Reloads when the screen returns, so an edited price or new stock is used.
  useFocusEffect(useCallback(() => setLines(loadLines(db, pieces)), [db, pieces]));
  return { ...cart, lines };
}
