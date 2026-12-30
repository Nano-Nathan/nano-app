'use client';

import {
  ActionIcon,
  Button,
  Divider,
  Group,
  Paper,
  Pill,
  Skeleton,
  Stack,
  Table,
  Tooltip,
} from '@mantine/core';
import { IconPlus, IconRefresh } from '@tabler/icons-react';
import { TableController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { COLUMNS_VAR, TONES } from '../../../const';
import { align, columns } from './const';
import columnMenu from './components/columnMenu';
import columnPicker from './components/columnPicker';
import ConfirmModal from './components/ConfirmModal';
import Empty from './components/Empty';
import EditPanel from './components/EditPanel';
import LinkModal from './components/LinkModal';
import type { CSSProperties } from 'react';
import type { NanoObject } from '@nano-app/core/types/objects';

/** Its card: the actions above the table, the table in the height left, its corners cut to the card */
const CARD: CSSProperties = { flexDirection: 'column', overflow: 'hidden' };

/** A table of a backend path, in a card: its filters as chips that remove them, buttons to refresh, to pick its columns and to create, a column per field shown with its header as soon as the columns are known, which sorts and filters by it, a skeleton under it while the rows load, a row per item that opens its form on a click or Enter, more rows as it scrolls to the end */
export default createView(TableController, table => {
  // Its columns shown, read once for the header, the grid and every row
  const aFields = table.visible();
  return (
    <Paper withBorder flex={1} mih={0} display="flex" style={CARD}>
      <Group justify="space-between" align="flex-start" gap="xs" wrap="nowrap" px="md" py="sm">
        <Pill.Group flex={1} miw={0}>
          {table.chips().map(({ name, label, text }) => (
            <Pill key={name} withRemoveButton onRemove={() => table.filter(name, undefined)}>
              {`${label}: ${text}`}
            </Pill>
          ))}
          {table.filters().length > 1 && (
            <Button variant="subtle" size="compact-sm" onClick={() => table.clearFilters()}>
              {table.text('nano.table.clearFilters')}
            </Button>
          )}
        </Pill.Group>
        <Group gap="xs" wrap="nowrap" ml="auto">
          <Tooltip label={table.text('nano.table.refresh')}>
            <ActionIcon
              variant="subtle"
              size="md"
              aria-label={table.text('nano.table.refresh')}
              loading={table.isBusy()}
              disabled={table.isLoading()}
              onClick={() => table.refresh()}
            >
              <IconRefresh size="1.125em" />
            </ActionIcon>
          </Tooltip>
          {columnPicker(table)}
          {table.allowed('create') && (
            <>
              <Divider orientation="vertical" />
              <Button
                leftSection={<IconPlus />}
                disabled={table.isLoading() || table.isForbidden()}
                onClick={() => table.open('edit')}
              >
                {table.text('nano.table.create')}
              </Button>
            </>
          )}
        </Group>
      </Group>
      <Stack flex={1} mih={0} gap={0}>
        <Table.ScrollContainer minWidth="min-content">
          <Table role="table" style={{ [COLUMNS_VAR]: columns(aFields) } as CSSProperties}>
            {aFields.length > 0 && (
              <Table.Thead role="rowgroup">
                <Table.Tr role="row">{aFields.map(oField => columnMenu(table, oField))}</Table.Tr>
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
                  {aFields.map(oField => {
                    // Its text, whole on hover when its column cuts it, in the color of its tone
                    const sText = table.cell(oRow, oField);
                    const sTone = table.tone(oRow, oField);
                    return (
                      <Table.Td
                        key={oField.name}
                        role="cell"
                        ta={align(oField)}
                        c={sTone && TONES[sTone]}
                        title={sText}
                      >
                        {sText}
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {table.isLoading() && <Skeleton flex={1} radius={0} />}
        {table.isEmpty() && <Empty text={table.text('nano.table.empty')} />}
        {table.isForbidden() && <Empty text={table.text('nano.table.forbidden')} />}
      </Stack>
      <EditPanel table={table} opened={table.opened('edit')} row={table.row()} />
      <ConfirmModal
        table={table}
        opened={table.opened('delete')}
        title={table.text('nano.table.delete')}
        text={table.text('nano.table.confirm')}
        loading={table.isSaving()}
        color="red"
        onConfirm={table.remove}
      />
      <ConfirmModal
        table={table}
        opened={table.opened('run')}
        title={table.text(`nano.action.${table.pending()}`)}
        text={table.text(`nano.action.${table.pending()}.confirm`)}
        loading={table.isSaving()}
        onConfirm={table.run}
      />
      <LinkModal table={table} />
    </Paper>
  );
});
