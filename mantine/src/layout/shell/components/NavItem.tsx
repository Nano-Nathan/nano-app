'use client';

import { NavLink, Stack, Text, Tooltip } from '@mantine/core';
import Link from 'next/link';
import { NavController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { SHELL_GAP } from '../const';
import Slot from './Slot';
import type { ShellLink } from '../../../types/shell';

/** A row of the navbar: a link to its page, or a group whose label stands over its links */
const NavItem = createView(NavController, (nav, { link, styles }) => {
  const { href, label, icon, links } = link as ShellLink;
  const sLabel = nav.text(label);

  // A group: its label, faded out on the rail, over its links, always shown
  if (links) {
    return (
      <Stack gap={SHELL_GAP} mt="md">
        <Text c="dimmed" px="sm" truncate style={styles.body}>
          {sLabel}
        </Text>
        {links.map(oLink => (
          <NavItem key={oLink.label} link={oLink} styles={styles} />
        ))}
      </Stack>
    );
  }

  // A link leads to its page and closes the menu of a phone; on the rail its label is a tooltip
  const isActive = nav.isActive(href);
  return (
    <Tooltip label={sLabel} position="right" disabled={!nav.isRail()}>
      <NavLink
        component={Link}
        href={href}
        active={isActive}
        onClick={nav.close}
        aria-label={sLabel}
        label={sLabel}
        noWrap
        leftSection={<Slot isActive={isActive}>{icon}</Slot>}
        styles={styles}
      />
    </Tooltip>
  );
});

export default NavItem;
