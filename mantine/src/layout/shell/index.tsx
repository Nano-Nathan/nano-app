import { createPage } from '@nano-app/frontend/server';
import { SHELL_ITEMS } from './const';
import Shell from './Shell';
import type { ReactNode } from 'react';
import type { ShellLink, ShellOptions } from '../../types/shell';

/** Layout of the pages with a session: the header, the navbar and the page; without one it goes to `login` */
export default function createShell(
  oOptions: ShellOptions,
): (props: { children: ReactNode }) => Promise<ReactNode> {
  const { title, logo, links = [], login = '/login' } = oOptions;
  const oItems = { ...SHELL_ITEMS, ...oOptions.items };
  return createPage<{ children: ReactNode }>({ redirect: login }, ({ children, session }) => {
    // The user of the session, only what the navbar shows
    const { name, email, image, role } = session.user;

    // Only the links the role of the user sees, at every level
    const fnVisible = (aLinks: ShellLink[]): ShellLink[] =>
      aLinks
        .filter(oLink => !oLink.roles || oLink.roles.includes(role))
        .map(oLink => (oLink.links ? { ...oLink, links: fnVisible(oLink.links) } : oLink));
    const aLinks = fnVisible(links);
    return (
      <Shell
        title={title}
        logo={logo}
        links={aLinks}
        items={oItems}
        login={login}
        user={{ name, email, image }}
      >
        {children}
      </Shell>
    );
  });
}
