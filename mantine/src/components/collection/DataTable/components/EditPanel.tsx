import { Button } from '@mantine/core';
import Form from '../../../input/Form';
import Panel from '../../../overlay/Panel';
import type { ReactNode } from 'react';
import type { TableController } from '@nano-app/controllers';
import type { NanoObject } from '@nano-app/core/types/objects';

/** The texts of its title and its submit for each write of its form */
const TEXTS = {
  create: { title: 'nano.table.create', submit: 'nano.table.create' },
  update: { title: 'nano.table.edit', submit: 'nano.table.save' },
};

/** The form of a row in a side panel, from the state its table reads: a new one without its id; an existing one can be deleted */
export default function EditPanel({
  table,
  opened,
  row,
}: {
  table: TableController;
  opened: boolean;
  row: NanoObject;
}): ReactNode {
  const oTexts = TEXTS[table.write()];
  const sForm = `table${table.props.path}`;
  return (
    <Panel
      opened={opened}
      onClose={table.close}
      title={table.text(oTexts.title)}
      cancel={table.text('nano.table.cancel')}
      start={
        table.canRemove() && (
          <Button color="red" onClick={() => table.open('delete', row)}>
            {table.text('nano.table.delete')}
          </Button>
        )
      }
      submit={
        table.canSave() && (
          <Button type="submit" form={sForm} loading={table.isSaving()}>
            {table.text(oTexts.submit)}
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
    </Panel>
  );
}
