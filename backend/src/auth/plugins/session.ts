import type { BetterAuthPlugin } from 'better-auth';
import type { Access, NanoObject } from '@nano-app/core';

/** Plugin of Better Auth whose session also says what its user may do, and whether its setup is pending: `{ user, session, access, setup }` */
export default async function session(
  fnAccess: (sRole?: string) => Promise<Access>,
  sInitial?: string,
): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { customSession } = await import('better-auth/plugins');
  return customSession(async ({ user, session }) => {
    // Nothing is granted to an initial admin before its setup
    const oUser: NanoObject = user;
    const setup = oUser.email === sInitial;
    return { user, session, setup, access: setup ? {} : await fnAccess(oUser.role) };
  });
}
