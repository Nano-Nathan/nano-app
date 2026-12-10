import { Button, Checkbox, Group, NumberInput, Stack, TextInput } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { IconSearch } from '@tabler/icons-react';
import type { FormEvent, ReactNode } from 'react';
import type { FormField, TableController } from '@nano-app/controllers';

/** The values of a form, by the name of each input */
function values(oEvent: FormEvent<HTMLFormElement>): unknown[] {
  oEvent.preventDefault();
  return [...new FormData(oEvent.currentTarget).values()];
}

/** The filter of a column by its type: checks of its choices, a range of numbers or days, or a search on Enter; called in the render of the table's view, so its reads are tracked */
export default function columnFilter(table: TableController, field: FormField): ReactNode {
  const { name } = field;
  const oRange = (table.filtered(name) ?? {}) as { from?: string; to?: string };
  const sType = table.filterType(field);
  // Checks of its choices, filtering as they change
  if (sType === 'checks')
    return (
      <Checkbox.Group value={table.checked(name)} onChange={aTexts => table.check(field, aTexts)}>
        <Stack gap="xs">
          {table.choices(field).map(({ value, label }) => (
            <Checkbox key={String(value)} value={String(value)} label={label} />
          ))}
        </Stack>
      </Checkbox.Group>
    );
  // A calendar of a range of days, filtering once both are picked
  if (sType === 'dates')
    return (
      <DatePicker
        type="range"
        defaultValue={[oRange.from ?? null, oRange.to ?? null]}
        onChange={aDays => aDays[1] && table.range(field, aDays)}
      />
    );
  // Two numbers, filtering on Enter or apply
  if (sType === 'numbers')
    return (
      <form onSubmit={oEvent => table.range(field, values(oEvent))}>
        <Stack gap="xs">
          <Group gap="xs" wrap="nowrap">
            <NumberInput
              name="from"
              label={table.text('nano.table.from')}
              defaultValue={oRange.from}
            />
            <NumberInput name="to" label={table.text('nano.table.to')} defaultValue={oRange.to} />
          </Group>
          <Button type="submit">{table.text('nano.table.apply')}</Button>
        </Stack>
      </form>
    );
  // A text, filtering on Enter
  return (
    <form onSubmit={oEvent => table.search(name, String(values(oEvent)[0]))}>
      <TextInput
        name="text"
        leftSection={<IconSearch size="1em" />}
        placeholder={table.text('nano.table.search')}
        defaultValue={table.filtered(name) as string | undefined}
      />
    </form>
  );
}
