import type { BetterAuthPlugin } from 'better-auth';
import type { Access, NanoObject } from '@nano-app/core';

/** Plugin of Better Auth whose session also says what its user may do: `{ user, session, access }` */
export default async function session(
  fnAccess: (sRole?: string) => Promise<Access>,
): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { customSession } = await import('better-auth/plugins');
  return customSession(async ({ user, session }) => {
    const oUser: NanoObject = user;
    return { user, session, access: await fnAccess(oUser.role) };
  });
}
