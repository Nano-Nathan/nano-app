import { Button, Menu } from '@mantine/core';
import { IconChevronUp, IconTrash } from '@tabler/icons-react';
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

/** The form of a row in a side panel, from the state its table reads: a new one without its id; an existing one has a menu of the actions on it, its deletion last */
export default function EditPanel({
  table,
  opened,
  row,
}: {
  table: TableController;
  opened: boolean;
  row: NanoObject;
}): ReactNode {
  const sWrite = table.write();
  const oTexts = TEXTS[sWrite];
  // Its actions, only on a row that exists, and its deletion last
  const aActions = sWrite === 'update' ? table.actions() : [];
  const isRemove = table.canRemove();
  const isMenu = aActions.length > 0 || isRemove;
  const sForm = `table${table.props.path}`;
  return (
    <Panel
      opened={opened}
      onClose={table.close}
      title={table.text(oTexts.title)}
      cancel={table.text('nano.table.cancel')}
      start={
        isMenu && (
          <Menu position="top-start">
            <Menu.Target>
              <Button variant="light" rightSection={<IconChevronUp />}>
                {table.text('nano.table.actions')}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {aActions.map(sAction => (
                <Menu.Item key={sAction} onClick={() => table.confirm(sAction)}>
                  {table.text(`nano.action.${sAction}`)}
                </Menu.Item>
              ))}
              {isRemove && aActions.length > 0 && <Menu.Divider />}
              {isRemove && (
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash />}
                  onClick={() => table.open('delete', row)}
                >
                  {table.text('nano.table.delete')}
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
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
        fields={table.inputs()}
        values={table.values()}
        onSubmit={table.save}
      />
    </Panel>
  );
}
