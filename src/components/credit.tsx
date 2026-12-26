import { Alert } from 'react-native';

import type { Customer } from '@/db/customers';
import { formatPesos } from '@/money';

export const dueOptions = [
  { label: 'No due date', value: null },
  { label: '7 days', value: 7 },
  { label: '15 days', value: 15 },
  { label: '30 days', value: 30 },
];

/** Runs save, asking first if the new utang would pass the customer's credit limit. */
export function checkLimit(customer: Customer, centavos: number, save: () => void) {
  const { name, balance, credit_limit_centavos: limit } = customer;
  if (limit === null || balance + centavos <= limit) return save();
  Alert.alert(
    'Over the credit limit',
    `${name} would owe ${formatPesos(balance + centavos)}. The limit is ${formatPesos(limit)}.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Add utang anyway', onPress: save },
    ]
  );
}
