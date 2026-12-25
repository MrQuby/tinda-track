/** Turns typed pesos such as "12.50" into centavos, or null if it isn't a valid amount. */
export function parsePesos(text: string) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Turns a typed count into a whole number, or null if it isn't one. */
export function parseCount(text: string) {
  return /^\d{1,6}$/.test(text.trim()) ? Number(text) : null;
}

export function centavosToText(centavos: number) {
  return (centavos / 100).toFixed(2);
}

export function formatPesos(centavos: number) {
  return `₱${centavosToText(centavos)}`;
}
