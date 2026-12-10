'use client';

import { Menu } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { AuthController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import Slot from './Slot';

/** Item of the user's menu that signs out and goes to `login` */
export default createView(AuthController, auth => (
  <Menu.Item
    leftSection={
      <Slot>
        <IconLogout />
      </Slot>
    }
    disabled={auth.isBusy()}
    onClick={auth.signOut}
  >
    {auth.text('nano.shell.logout')}
  </Menu.Item>
));
