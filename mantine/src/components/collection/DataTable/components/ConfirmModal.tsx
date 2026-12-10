import { Button, Text } from '@mantine/core';
import Dialog from '../../../overlay/Dialog';
import type { ReactNode } from 'react';
import type { TableController } from '@nano-app/controllers';

/** The confirmation of a write on a row in a dialog over its form, open as its table reads it: its title names the write, also on its submit; cancel goes back to the form */
export default function ConfirmModal({
  table,
  opened,
  title,
  text,
  loading,
  color,
  onConfirm,
}: {
  table: TableController;
  opened: boolean;
  title: string;
  text: string;
  loading: boolean;
  color?: string;
  onConfirm(): void;
}): ReactNode {
  return (
    <Dialog
      opened={opened}
      onClose={table.cancel}
      title={title}
      cancel={table.text('nano.table.cancel')}
      submit={
        <Button color={color} onClick={onConfirm} loading={loading}>
          {title}
        </Button>
      }
    >
      <Text>{text}</Text>
    </Dialog>
  );
}
