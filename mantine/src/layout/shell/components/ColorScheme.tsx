'use client';

import { Box, Menu, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { IconMoon, IconSun } from '@tabler/icons-react';
import Slot from './Slot';
import type { ReactNode } from 'react';

/** Item of the user's menu that switches between the light and the dark color scheme */
export default function ColorScheme({ label }: { label: string }): ReactNode {
  // The scheme in use, `light` or `dark` also when it follows the system
  const { setColorScheme } = useMantineColorScheme();
  const sScheme = useComputedColorScheme('light');
  return (
    <Menu.Item
      closeMenuOnClick={false}
      leftSection={
        <Slot>
          <Box component={IconMoon} darkHidden />
          <Box component={IconSun} lightHidden />
        </Slot>
      }
      onClick={() => setColorScheme(sScheme === 'dark' ? 'light' : 'dark')}
    >
      {label}
    </Menu.Item>
  );
}
