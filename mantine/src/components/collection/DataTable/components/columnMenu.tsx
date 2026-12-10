import { Fragment } from 'react';
import { Button, Divider, Group, Popover, Stack, Table, UnstyledButton } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconFilter,
  IconSortAscendingLetters,
  IconSortDescendingLetters,
} from '@tabler/icons-react';
import columnFilter from './columnFilter';
import type { ReactNode } from 'react';
import type { FormField, TableController } from '@nano-app/controllers';

/** The header of a column: its label, with its sort and its filter when it has them, opens a popover to sort and filter by it; called in the render of the table's view, so its reads are tracked */
export default function columnMenu(table: TableController, field: FormField): ReactNode {
  const { name } = field;
  const sSorted = table.sorted(name);
  const isFiltered = table.filtered(name) !== undefined;
  // A button of each direction of the sort, the light one when it is on
  const aSorts = [
    { direction: 'asc', text: 'nano.table.sortAsc', icon: <IconSortAscendingLetters /> },
    { direction: 'desc', text: 'nano.table.sortDesc', icon: <IconSortDescendingLetters /> },
  ] as const;
  return (
    <Table.Th key={name} role="columnheader">
      <Popover position="bottom-start" opened={table.menuOpened(name)} onDismiss={table.closeMenu}>
        <Popover.Target>
          <UnstyledButton onClick={() => table.toggleMenu(name)}>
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
            <Fragment key={JSON.stringify(table.filtered(name))}>
              {columnFilter(table, field)}
            </Fragment>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Table.Th>
  );
}
