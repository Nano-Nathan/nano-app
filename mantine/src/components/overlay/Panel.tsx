import { Box, Button, Divider, Drawer, Group } from '@mantine/core';
import type { ReactNode } from 'react';

/** The side panel of nano-app: its title, its content that scrolls, then under a line pinned to the bottom an action apart at the start, the cancel that closes it and its submit */
export default function Panel({
  opened,
  onClose,
  title,
  cancel,
  submit,
  start,
  children,
}: {
  opened: boolean;
  onClose(): void;
  title: string;
  cancel: string;
  submit: ReactNode;
  start?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      title={title}
      closeButtonProps={{ 'aria-label': cancel }}
    >
      <Box flex={1} mih={0} py="md" style={{ overflowY: 'auto' }}>
        {children}
      </Box>
      <Divider mx="-md" />
      <Group justify="flex-end" py="md">
        {start && <Box mr="auto">{start}</Box>}
        <Button variant="default" onClick={onClose}>
          {cancel}
        </Button>
        {submit}
      </Group>
    </Drawer>
  );
}
