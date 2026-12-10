import { Button, Divider, Group, Popover, Stack, Table, UnstyledButton } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconFilter,
  IconSortAscendingLetters,
  IconSortDescendingLetters,
} from '@tabler/icons-react';
import ColumnFilter from './ColumnFilter';
import type { ReactNode } from 'react';
import type { FormField, TableController } from '@nano-app/controllers';

/** The header of a column: its label, with its sort and its filter when it has them, opens a popover to sort and filter by it */
export default function ColumnMenu({
  table,
  field,
}: {
  table: TableController;
  field: FormField;
}): ReactNode {
  const { name } = field;
  const sSorted = table.sorted(name);
  const isFiltered = table.filtered(name) !== undefined;
  // A button of each direction of the sort, the light one when it is on
  const aSorts = [
    { direction: 'asc', text: 'nano.table.sortAsc', icon: <IconSortAscendingLetters /> },
    { direction: 'desc', text: 'nano.table.sortDesc', icon: <IconSortDescendingLetters /> },
  ] as const;
  return (
    <Table.Th role="columnheader">
      <Popover position="bottom-start">
        <Popover.Target>
          <UnstyledButton>
            <Group gap="xs" wrap="nowrap">
              {table.text(field.label ?? name)}
              {sSorted === 'asc' && <IconArrowUp size="1em" />}
              {sSorted === 'desc' && <IconArrowDown size="1em" />}
              {isFiltered && <IconFilter size="1em" />}
            </Group>
          </UnstyledButton>
        </Popover.Target>
        <Popover.Dropdown>
          <Stack gap="xs">
            {aSorts.map(({ direction, text, icon }) => (
              <Button
                key={direction}
                variant={sSorted === direction ? 'light' : 'subtle'}
                justify="flex-start"
                leftSection={icon}
                onClick={() => table.sort(name, direction)}
              >
                {table.text(text)}
              </Button>
            ))}
            <Divider />
            <ColumnFilter key={JSON.stringify(table.filtered(name))} table={table} field={field} />
            {isFiltered && (
              <Button variant="subtle" color="red" onClick={() => table.filter(name, undefined)}>
                {table.text('nano.table.clear')}
              </Button>
            )}
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Table.Th>
  );
}
