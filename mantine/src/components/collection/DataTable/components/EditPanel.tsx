import { ActionIcon, Button, Group, Menu } from '@mantine/core';
import { IconDots } from '@tabler/icons-react';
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

/** The form of a row in a side panel, from the state its table reads: a new one without its id; an existing one can be deleted, and has a menu of the actions on it */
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
  // Its actions, only on a row that exists
  const isUpdate = sWrite === 'update';
  const aActions = table.actions();
  const sForm = `table${table.props.path}`;
  return (
    <Panel
      opened={opened}
      onClose={table.close}
      title={table.text(oTexts.title)}
      cancel={table.text('nano.table.cancel')}
      start={
        <Group gap="xs">
          {table.canRemove() && (
            <Button color="red" onClick={() => table.open('delete', row)}>
              {table.text('nano.table.delete')}
            </Button>
          )}
          {isUpdate && aActions.length > 0 && (
            <Menu position="top-start">
              <Menu.Target>
                <ActionIcon
                  variant="default"
                  size="input-sm"
                  aria-label={table.text('nano.table.actions')}
                >
                  <IconDots />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {aActions.map(sAction => (
                  <Menu.Item key={sAction} onClick={() => table.confirm(sAction)}>
                    {table.text(`nano.action.${sAction}`)}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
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
