'use client';

import { AppShell, Stack, Title } from '@mantine/core';
import { NavController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { HEADINGS } from '../../const';
import { SHELL_GAP, SHELL_LABEL, SHELL_LINK, SHELL_SIZES, SHELL_STYLES, SHELL_TEXT } from './const';
import Header from './components/Header';
import NavItem from './components/NavItem';
import type { ShellLink } from '../../types/shell';

/** The header, the navbar with the links under it, and the page with its title */
export default createView(
  NavController,
  (nav, { title, logo, links, items, login, user, children }) => {
    // On a desktop the navbar is open, or a rail of icons once collapsed; on a phone it opens as the menu
    const isRail = nav.isRail();
    const oShell = isRail
      ? { width: SHELL_SIZES.rail, text: SHELL_TEXT.closed }
      : { width: SHELL_SIZES.navbar, text: SHELL_TEXT.open };
    const oLinkStyles = { root: SHELL_LINK, body: oShell.text, label: SHELL_LABEL };
    return (
      <AppShell
        header={{ height: SHELL_SIZES.header }}
        navbar={{
          width: oShell.width,
          breakpoint: 'sm',
          collapsed: { mobile: !nav.isToggled() },
        }}
        padding="md"
        styles={SHELL_STYLES}
      >
        <AppShell.Header>
          <Header nav={nav} title={title} logo={logo} user={user} items={items} login={login} />
        </AppShell.Header>
        <AppShell.Navbar p="xs">
          <AppShell.Section grow>
            <Stack gap={SHELL_GAP}>
              {links.map((oLink: ShellLink) => (
                <NavItem key={oLink.label} link={oLink} styles={oLinkStyles} />
              ))}
            </Stack>
          </AppShell.Section>
        </AppShell.Navbar>
        <AppShell.Main display="flex" h="100dvh">
          <Stack gap="md" flex={1} miw={0} mih={0}>
            <Title order={HEADINGS.page}>{nav.title()}</Title>
            {children}
          </Stack>
        </AppShell.Main>
      </AppShell>
    );
  },
);
