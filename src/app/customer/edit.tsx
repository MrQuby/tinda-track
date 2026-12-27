import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { Button, Field, FormScreen } from '@/components/ui';
import { getCustomer, saveCustomer } from '@/db/customers';
import { centavosToText, parsePesos } from '@/money';

/** Adds a customer, or edits the one in the id param. */
export default function EditCustomerScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const [customer] = useState(() => (params.id ? getCustomer(db, Number(params.id)) : null));
  const savedLimit = customer?.credit_limit_centavos ?? null;

  const [name, setName] = useState(customer?.name ?? '');
  const [contact, setContact] = useState(customer?.contact ?? '');
  const [limit, setLimit] = useState(savedLimit === null ? '' : centavosToText(savedLimit));
  const [errors, setErrors] = useState<{ name?: string; limit?: string }>({});

  function save() {
    const centavos = limit.trim() ? parsePesos(limit) : null;
    const badLimit = limit.trim() !== '' && centavos === null;
    setErrors({
      name: name.trim() ? undefined : 'Enter the customer’s name.',
      limit: badLimit ? 'Enter an amount in pesos, like 500.' : undefined,
    });
    if (!name.trim() || badLimit) return;
    saveCustomer(db, customer?.id ?? null, {
      name: name.trim(),
      contact: contact.trim() || null,
      credit_limit_centavos: centavos,
    });
    router.back();
  }

  return (
    <FormScreen
      title={customer ? 'Edit customer' : 'Add customer'}
      footer={<Button title="Save customer" onPress={save} />}>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoFocus={!customer}
      />
      <Field
        label="Phone number (optional)"
        value={contact}
        onChangeText={setContact}
        keyboardType="phone-pad"
      />
      <Field
        label="Credit limit (₱, optional)"
        value={limit}
        onChangeText={setLimit}
        error={errors.limit}
        keyboardType="decimal-pad"
      />
    </FormScreen>
  );
}
