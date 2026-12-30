import { Button, CopyButton, TextInput } from '@mantine/core';
import Dialog from '../../../overlay/Dialog';
import type { ReactNode } from 'react';
import type { TableController } from '@nano-app/controllers';

/** The link an action gave, as the one of an invitation, in a dialog to copy it */
export default function LinkModal({ table }: { table: TableController }): ReactNode {
  return (
    <Dialog
      opened={table.opened('link')}
      onClose={table.cancel}
      title={table.text('nano.invite.link')}
      cancel={table.text('nano.table.close')}
      submit={
        <CopyButton value={table.link()}>
          {({ copied, copy }) => (
            <Button onClick={copy}>
              {table.text(`nano.invite.${copied ? 'copied' : 'copy'}`)}
            </Button>
          )}
        </CopyButton>
      }
    >
      <TextInput
        readOnly
        label={table.text('nano.invite.link')}
        description={table.text('nano.invite.expires')}
        value={table.link()}
      />
    </Dialog>
  );
}
