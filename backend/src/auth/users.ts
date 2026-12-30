import { Logger, NanoError } from '@nano-app/core';
import { adminRoles } from './admin/roles';
import { create, pending, registered, save } from './invitations';
import invitation from './plugins/invitation';
import type { Auth as BetterAuthInstance, BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { AuthOptions } from '../types/auth';

/** The plugin of the invitations when they are on; fails at startup without what they and the initial admin need */
export async function userPlugins(
  { admin, invitations, emailAndPassword }: AuthOptions,
  oAdmin?: BetterAuthPlugin,
): Promise<BetterAuthPlugin[]> {
  // The initial admin enters as any other user: with the mail of its invitation
  if (admin && !invitations?.sendInvitation)
    throw new NanoError(
      'auth: `admin` needs `invitations.sendInvitation`, which mails the link of its first sign-in.',
    );
  if (!invitations) return [];

  // They are for users with a role, who register with a password
  if (!oAdmin)
    throw new NanoError(
      "auth: `invitations` need the roles of Better Auth's admin plugin. Add `admin()` to `auth.plugins`.",
    );
  if (!emailAndPassword?.enabled)
    throw new NanoError('auth: `invitations` need `emailAndPassword.enabled`.');
  if (!URL.canParse(invitations.login))
    throw new NanoError(
      'auth: `invitations.login` is the url of the login their links open, as `https://app.com/login`.',
    );
  return [await invitation()];
}

/** Creates the initial admin, with the first of the `adminRoles`, in an app without users */
export async function createInitial(
  oAuth: BetterAuthInstance<any>,
  { admin }: AuthOptions,
  oAdmin: BetterAuthPlugin,
): Promise<void> {
  const { internalAdapter } = await oAuth.$context;
  if (!admin?.email || (await internalAdapter.countTotalUsers())) return;

  // As the server, its email vouched by the environment
  const { email } = admin;
  const [role] = adminRoles(oAdmin);
  const oApi: NanoObject = oAuth.api;
  await oApi.createUser({ body: { email, name: email, role, data: { emailVerified: true } } });
}

/** Mails the initial admin its invitation while it is not registered and has none in force; a failure is only logged */
export async function inviteInitial(
  oAuth: BetterAuthInstance<any>,
  { admin, invitations }: AuthOptions,
): Promise<void> {
  if (!admin?.email || !invitations?.sendInvitation) return;
  let sToken = '';
  try {
    // Nothing to mail to a registered one, or with an invitation still in force
    const oContext = await oAuth.$context;
    const oFound = await oContext.internalAdapter.findUserByEmail(admin.email);
    const oUser: NanoObject | undefined = oFound?.user;
    if (!oUser || (await registered(oContext, [oUser.id])).has(oUser.id)) return;
    if (await pending(oContext, oUser)) return;

    // Saved only once its mail is out: otherwise the next startup sends another
    const oInvitation = create(invitations, oUser);
    sToken = oInvitation.token;
    const { email, role } = oUser;
    await invitations.sendInvitation({ email, role, url: oInvitation.url });
    await save(oContext, oUser, oInvitation);
  } catch (oError) {
    // Without the link, which the error may bring
    const sReason = String(oError).replaceAll(sToken || '\0', '***');
    Logger.error(
      'The invitation of the initial admin was not sent; the next startup tries again.',
      sReason,
    );
  }
}
