import { NanoError } from '@nano-app/core';
import { adminRoles } from './admin/roles';
import invitation from './plugins/invitation';
import setup, { initialEmail } from './plugins/setup';
import type { Auth as BetterAuthInstance, BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { AuthOptions, InitialAdmin } from '../types/auth';

/** The plugins of the initial admin and the invitations, each when its option is on; fails at startup without what they need */
export async function userPlugins(
  { admin, invitations, emailAndPassword }: AuthOptions,
  oAdmin?: BetterAuthPlugin,
): Promise<BetterAuthPlugin[]> {
  // Nothing to add without them
  if (!admin && !invitations) return [];

  // They give roles and sign in with a password
  if (!oAdmin)
    throw new NanoError(
      "auth: `admin` and `invitations` need the roles of Better Auth's admin plugin. Add `admin()` to `auth.plugins`.",
    );
  if (!emailAndPassword?.enabled)
    throw new NanoError('auth: `admin` and `invitations` need `emailAndPassword.enabled`.');
  if (invitations && emailAndPassword.disableSignUp)
    throw new NanoError(
      'auth: `invitations` need the sign-up. Remove `emailAndPassword.disableSignUp`: without an invitation nobody signs up.',
    );
  if (admin && !admin.sendConfirmation)
    throw new NanoError(
      'auth: `admin` needs `sendConfirmation`, which mails the link that ends its first sign-in.',
    );

  return [
    ...(invitations ? [await invitation(invitations, oAdmin)] : []),
    ...(admin ? [await setup(admin)] : []),
  ];
}

/** Creates the initial admin, with the first of the `adminRoles`, when it has a password and there are no users */
export async function createInitial(
  oAuth: BetterAuthInstance<any>,
  oInitial: InitialAdmin,
  oAdmin: BetterAuthPlugin,
): Promise<void> {
  // Only with a password, in an app without users
  const { password } = oInitial;
  const { internalAdapter } = await oAuth.$context;
  if (!password || (await internalAdapter.countTotalUsers())) return;

  // Creates it as the server, its email taken as verified so it can sign in
  const email = initialEmail(oInitial);
  const [role] = adminRoles(oAdmin);
  const oApi: NanoObject = oAuth.api;
  await oApi.createUser({
    body: { email, password, name: email, role, data: { emailVerified: true } },
  });
}
