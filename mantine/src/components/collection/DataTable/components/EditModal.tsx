import { Button } from '@mantine/core';
import Form from '../../../input/Form';
import Dialog from '../../../overlay/Dialog';
import type { ReactNode } from 'react';
import type { TableController } from '@nano-app/controllers';
import type { NanoObject } from '@nano-app/core/types/objects';

/** The form of a row in a dialog, from the state its table reads: a new one without its id; an existing one can be deleted */
export default function EditModal({
  table,
  opened,
  row,
}: {
  table: TableController;
  opened: boolean;
  row: NanoObject;
}): ReactNode {
  // Whether it creates a row or edits one: its texts, and what the user may do
  const oMode = row.id
    ? {
        title: 'nano.table.edit',
        submit: 'nano.table.save',
        action: 'update',
        isRemovable: table.allowed('delete'),
      }
    : {
        title: 'nano.table.create',
        submit: 'nano.table.create',
        action: 'create',
        isRemovable: false,
      };
  const sForm = `table${table.props.path}`;
  return (
    <Dialog
      opened={opened}
      onClose={table.close}
      title={table.text(oMode.title)}
      cancel={table.text('nano.table.cancel')}
      start={
        oMode.isRemovable && (
          <Button color="red" onClick={() => table.open('delete', row)}>
            {table.text('nano.table.delete')}
          </Button>
        )
      }
      submit={
        table.allowed(oMode.action) && (
          <Button type="submit" form={sForm} loading={table.isBusy()}>
            {table.text(oMode.submit)}
          </Button>
        )
      }
    >
      <Form
        key={row.id ?? ''}
        name={sForm}
        fields={table.fields()}
        values={table.values()}
        onSubmit={table.save}
      />
    </Dialog>
  );
}
