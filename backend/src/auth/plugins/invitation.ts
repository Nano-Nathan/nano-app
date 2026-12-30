import { adminRoles, roleNames } from '../admin/roles';
import { INVITATION_AGE, INVITE_BODY, TOKEN_LENGTH, USER_ERRORS } from '../const';
import link from '../link';
import type { BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { InvitationOptions } from '../../types/auth';

/** Plugin of Better Auth whose `adminRoles` invite with a link of one use, the only way to sign up */
export default async function invitation(
  { sendInvitation }: InvitationOptions,
  oAdmin: BetterAuthPlugin,
): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { APIError, createAuthEndpoint, getOAuthState, sensitiveSessionMiddleware } =
    await import('better-auth/api');
  const { generateRandomString } = await import('better-auth/crypto');

  // The roles that invite, and those an invitation gives
  const aAdmins = adminRoles(oAdmin);
  const aRoles = await roleNames(oAdmin);

  return {
    id: 'nano-app-invitation',
    endpoints: {
      invite: createAuthEndpoint(
        '/invite',
        { method: 'POST', body: INVITE_BODY, use: [sensitiveSessionMiddleware] },
        async oContext => {
          const { body, context } = oContext;
          const { role, email, redirectTo } = body;

          // Only the highest roles invite, to a role that exists
          const oUser: NanoObject = context.session.user;
          const isAdmin = oUser.role?.split(',').some((sRole: string) => aAdmins.includes(sRole));
          if (!isAdmin) throw APIError.from('FORBIDDEN', USER_ERRORS.forbidden);
          if (!aRoles.includes(role)) throw APIError.from('BAD_REQUEST', USER_ERRORS.roleNotFound);

          // An email without a user
          const { internalAdapter } = context;
          if (await internalAdapter.findUserByEmail(email))
            throw APIError.from('BAD_REQUEST', USER_ERRORS.userExists);

          // Keeps the invitation under its token
          const sToken = generateRandomString(TOKEN_LENGTH);
          await internalAdapter.createVerificationValue({
            identifier: `invitation:${sToken}`,
            value: JSON.stringify({ role, email }),
            expiresAt: new Date(Date.now() + INVITATION_AGE),
          });

          // Mails its link when the app says how, and answers it to share
          const sUrl = link(redirectTo, { invitation: sToken, email });
          if (sendInvitation)
            await context.runInBackgroundOrAwait(sendInvitation({ email, role, url: sUrl }));
          return { url: sUrl };
        },
      ),
    },
    init: () => ({
      options: {
        // The admin vouches for the email it invites: a provider that verified it signs in its user
        account: { accountLinking: { requireLocalEmailVerified: false } },
        databaseHooks: {
          user: {
            create: {
              before: async (oUser, oContext) => {
                // The server and an admin create users without an invitation
                if (!oContext?.request || oContext.path === '/admin/create-user') return;

                // The invitation of the sign-up, back from a provider in its state, for its email
                const { internalAdapter } = oContext.context;
                const sToken = oContext.body?.invitation ?? (await getOAuthState())?.invitation;
                const sKey = `invitation:${sToken}`;
                const oFound = await internalAdapter.findVerificationValue(sKey);
                if (!oFound) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationRequired);
                const { role, email } = JSON.parse(oFound.value);
                if (email !== oUser.email)
                  throw APIError.from('FORBIDDEN', USER_ERRORS.invitationEmail);

                // Uses it, once, and gives its role
                const oUsed = await internalAdapter.consumeVerificationValue(sKey);
                if (!oUsed) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationRequired);
                return { data: { role } };
              },
            },
          },
        },
      },
    }),
  };
}
