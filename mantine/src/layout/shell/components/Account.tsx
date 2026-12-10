import { Avatar, Group, Menu, Stack, Text, UnstyledButton } from '@mantine/core';
import ColorScheme from './ColorScheme';
import Logout from './Logout';
import type { ReactNode } from 'react';
import type { ShellItems, ShellUser } from '../../../types/shell';

/** The avatar of the user at the right of the header, which opens the menu of the items that are on: the user, the color scheme and its sign-out */
export default function Account({
  user,
  items,
  login,
  theme,
}: {
  user: ShellUser;
  items: ShellItems;
  login: string;
  theme: string;
}): ReactNode {
  const oAvatar = <Avatar src={user.image} name={user.name} size="md" />;
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <UnstyledButton aria-label={user.name}>{oAvatar}</UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {items.user && (
          <>
            <Group gap="sm" px="sm" py="xs" wrap="nowrap">
              {oAvatar}
              <Stack gap={0} miw={0}>
                <Text truncate>{user.name}</Text>
                <Text c="dimmed" truncate>
                  {user.email}
                </Text>
              </Stack>
            </Group>
            <Menu.Divider />
          </>
        )}
        {items.theme && <ColorScheme label={theme} />}
        {items.logout && <Logout login={login} />}
      </Menu.Dropdown>
    </Menu>
  );
}
