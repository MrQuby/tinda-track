import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { checkLimit, dueOptions } from '@/components/credit';
import { Button, Choices, Field, FormScreen, HeaderAmount, Text } from '@/components/ui';
import { getCustomer, recordPayment } from '@/db/customers';
import { addUtang } from '@/db/sales';
import { centavosToText, formatPesos, parsePesos } from '@/money';

/** Records a payment, or an utang that didn't come from a sale. */
export default function CreditScreen() {
  const params = useLocalSearchParams<{ id: string; type: 'payment' | 'utang' }>();
  const db = useSQLiteContext();
  const [customer] = useState(() => getCustomer(db, Number(params.id)));
  const [amount, setAmount] = useState('');
  const [dueInDays, setDueInDays] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const isPayment = params.type === 'payment';
  const title = isPayment ? 'Record payment' : 'Add utang';

  if (!customer) {
    return (
      <FormScreen title={title}>
        <Text>This customer was not found.</Text>
      </FormScreen>
    );
  }
  const { id, name, balance } = customer;

  function save() {
    const centavos = parsePesos(amount);
    if (!centavos) return setError('Enter an amount in pesos, like 100.');
    if (isPayment) {
      if (centavos > balance) return setError(`${name} only owes ${formatPesos(balance)}.`);
      recordPayment(db, id, centavos);
      return router.back();
    }
    checkLimit(customer!, centavos, () => {
      addUtang(db, { customerId: id, dueInDays }, centavos);
      router.back();
    });
  }

  return (
    <FormScreen
      title={title}
      header={<HeaderAmount label={`${name} owes`} amount={formatPesos(balance)} />}
      footer={<Button title={isPayment ? 'Save payment' : 'Save utang'} onPress={save} />}>
      <Field
        label="Amount (₱)"
        value={amount}
        onChangeText={setAmount}
        error={error}
        keyboardType="decimal-pad"
        autoFocus
      />
      {isPayment && balance > 0 && (
        <Choices
          options={[{ label: `Pay all, ${formatPesos(balance)}`, value: centavosToText(balance) }]}
          value={amount}
          onChange={setAmount}
        />
      )}
      {!isPayment && (
        <>
          <Text weight="medium">When is it due?</Text>
          <Choices options={dueOptions} value={dueInDays} onChange={setDueInDays} />
        </>
      )}
    </FormScreen>
  );
}
