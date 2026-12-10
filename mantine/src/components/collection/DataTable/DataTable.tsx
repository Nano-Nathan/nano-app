'use client';

import { ActionIcon, Button, Group, Paper, Skeleton, Stack, Table, Tooltip } from '@mantine/core';
import { IconPlus, IconRefresh } from '@tabler/icons-react';
import { TableController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { COLUMNS_VAR } from '../../../const';
import DeleteModal from './components/DeleteModal';
import Empty from './components/Empty';
import EditPanel from './components/EditPanel';
import type { CSSProperties } from 'react';
import type { NanoObject } from '@nano-app/core/types/objects';

/** Its card: the actions above the table, the table in the height left, its corners cut to the card */
const CARD: CSSProperties = { flexDirection: 'column', overflow: 'hidden' };

/** A table of a backend path, in a card: buttons to refresh and to create, a column per field with its header as soon as the columns are known, a skeleton under it while the rows load, a row per item that opens its form on a click or Enter, more rows as it scrolls to the end */
export default createView(TableController, table => {
  // Its columns, read once for the header, the grid and every row
  const aFields = table.fields();
  return (
    <Paper withBorder flex={1} mih={0} display="flex" style={CARD}>
      <Group justify="flex-end" gap="xs" px="md" py="sm">
        <Tooltip label={table.text('nano.table.refresh')}>
          <ActionIcon
            variant="default"
            size="input-sm"
            aria-label={table.text('nano.table.refresh')}
            loading={table.isBusy()}
            disabled={table.isLoading()}
            onClick={() => table.refresh()}
          >
            <IconRefresh />
          </ActionIcon>
        </Tooltip>
        {table.allowed('create') && (
          <Button
            leftSection={<IconPlus />}
            disabled={table.isLoading()}
            onClick={() => table.open('edit')}
          >
            {table.text('nano.table.create')}
          </Button>
        )}
      </Group>
      <Stack flex={1} mih={0} gap={0}>
        <Table.ScrollContainer minWidth="max-content">
          <Table role="table" style={{ [COLUMNS_VAR]: aFields.length } as CSSProperties}>
            {aFields.length > 0 && (
              <Table.Thead role="rowgroup">
                <Table.Tr role="row">
                  {aFields.map(oField => (
                    <Table.Th key={oField.name} role="columnheader">
                      {table.text(oField.label ?? oField.name)}
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
            )}
            <Table.Tbody role="rowgroup" onScroll={oEvent => table.scroll(oEvent.currentTarget)}>
              {table.rows().map((oRow: NanoObject) => (
                <Table.Tr
                  key={oRow.id}
                  role="row"
                  tabIndex={0}
                  onClick={() => table.open('edit', oRow)}
                  onKeyDown={oEvent => table.press(oEvent.key, oRow)}
                >
                  {aFields.map(oField => (
                    <Table.Td key={oField.name} role="cell">
                      {table.cell(oRow, oField)}
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {table.isLoading() && <Skeleton flex={1} radius={0} />}
        {table.isEmpty() && <Empty text={table.text('nano.table.empty')} />}
      </Stack>
      <EditPanel table={table} opened={table.opened('edit')} row={table.row()} />
      <DeleteModal table={table} opened={table.opened('delete')} />
    </Paper>
  );
});
