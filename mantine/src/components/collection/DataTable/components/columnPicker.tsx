import { ActionIcon, Checkbox, Popover, Stack, Tooltip } from '@mantine/core';
import { IconColumns3 } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { TableController } from '@nano-app/controllers';

/** The button of a table's bar that opens a check per column, to show or hide it; called in the render of the table's view, so its reads are tracked */
export default function columnPicker(table: TableController): ReactNode {
  const sLabel = table.text('nano.table.columns');
  return (
    <Popover position="bottom-end" trapFocus>
      <Popover.Target>
        <Tooltip label={sLabel}>
          <ActionIcon variant="subtle" size="md" aria-label={sLabel}>
            <IconColumns3 size="1.125em" />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <Checkbox.Group value={table.shown()} onChange={aNames => table.show(aNames)}>
          <Stack gap="xs">
            {table.fields().map(({ name, label }) => (
              <Checkbox key={name} value={name} label={table.text(label ?? name)} />
            ))}
          </Stack>
        </Checkbox.Group>
      </Popover.Dropdown>
    </Popover>
  );
}
