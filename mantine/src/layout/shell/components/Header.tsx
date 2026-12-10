import { ActionIcon, Avatar, Group, Title } from '@mantine/core';
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconMenu2,
} from '@tabler/icons-react';
import { HEADINGS, PRIMARY_TEXT } from '../../../const';
import Account from './Account';
import type { ReactNode } from 'react';
import type { NavController } from '@nano-app/controllers';
import type { ShellItems, ShellUser } from '../../../types/shell';

/** The bar of the header: the buttons that collapse the navbar on a desktop and open it on a phone, the brand and the user's menu */
export default function Header({
  nav,
  title,
  logo,
  user,
  items,
  login,
}: {
  nav: NavController;
  title: string;
  logo?: string;
  user: ShellUser;
  items: ShellItems;
  login: string;
}): ReactNode {
  const oDesktopIcon = nav.isCollapsed() ? (
    <IconLayoutSidebarLeftExpand />
  ) : (
    <IconLayoutSidebarLeftCollapse />
  );
  // Both buttons are the same but for what they do, their icon and the screens they show on
  const oButton = {
    variant: 'subtle',
    c: PRIMARY_TEXT,
    size: 'lg',
    'aria-label': nav.text('nano.shell.menu'),
  };
  return (
    <Group h="100%" px="md" gap="sm" wrap="nowrap">
      <ActionIcon {...oButton} onClick={nav.collapse} visibleFrom="sm">
        {oDesktopIcon}
      </ActionIcon>
      <ActionIcon {...oButton} onClick={nav.toggle} hiddenFrom="sm">
        <IconMenu2 />
      </ActionIcon>
      <Avatar src={logo} name={title} size="md" radius="sm" />
      <Title order={HEADINGS.brand} lineClamp={1} flex={1}>
        {title}
      </Title>
      <Account user={user} items={items} login={login} theme={nav.text('nano.shell.theme')} />
    </Group>
  );
}
