import { ACCEPT_BODY, ACCEPT_PATH, USER_ERRORS } from '../const';
import { invited, keyOf, registered } from '../invitations';
import { failure } from './contract';
import type { BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';

/** Plugin of Better Auth where a user registers only with its invitation: nobody signs up, and a user an admin created enters for the first time with its link */
export default async function invitation(): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { APIError, createAuthEndpoint, createAuthMiddleware, getOAuthState } =
    await import('better-auth/api');
  const { setSessionCookie } = await import('better-auth/cookies');
  const { parseUserInput } = await import('better-auth/db');

  /** The user of the invitation a request brings, back from a provider in its state; 403 without one in force */
  async function guest(oContext: NanoObject): Promise<NanoObject> {
    const sToken = oContext.body?.invitation ?? (await getOAuthState())?.invitation;
    const oUser = await invited(oContext.context, sToken);
    if (!oUser) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationRequired);
    return oUser;
  }

  /** Whether the server or an admin does it, who need no invitation */
  function isFree(oContext: NanoObject | null): boolean {
    return !oContext?.request || oContext.path?.startsWith('/admin/');
  }

  return {
    id: 'nano-app-invitation',
    hooks: {
      before: [
        {
          // The same answer for any email, also one with a user
          matcher: oContext => Boolean(oContext.request) && oContext.path === '/sign-up/email',
          handler: createAuthMiddleware(async () => {
            // Answered here as an ApiResponse: the hooks after an endpoint do not run
            throw new APIError('FORBIDDEN', failure(USER_ERRORS.invitationRequired));
          }),
        },
      ],
    },
    endpoints: {
      acceptInvitation: createAuthEndpoint(
        ACCEPT_PATH,
        { method: 'POST', body: ACCEPT_BODY },
        async oContext => {
          const { email, password, name, ...oRest } = oContext.body;
          const { internalAdapter, options, password: oPassword } = oContext.context;

          // Only its own email
          const { id, email: sEmail } = await guest(oContext);
          if (email !== sEmail) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationEmail);

          // A password of the length Better Auth asks, and the fields a user may set
          const { minPasswordLength, maxPasswordLength } = oPassword.config;
          if (password.length < minPasswordLength)
            throw APIError.from('BAD_REQUEST', USER_ERRORS.passwordTooShort);
          if (password.length > maxPasswordLength)
            throw APIError.from('BAD_REQUEST', USER_ERRORS.passwordTooLong);
          const oData = { ...parseUserInput(options, oRest, 'update'), name };

          // Its account, which uses the invitation, then its data and its session
          await internalAdapter.linkAccount({
            userId: id,
            accountId: id,
            providerId: 'credential',
            password: await oPassword.hash(password),
          });
          const oUser = await internalAdapter.updateUser(id, oData);
          const oSession = await internalAdapter.createSession(id);
          await setSessionCookie(oContext, { session: oSession, user: oUser });
          return { status: true };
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
              before: async (_oUser, oContext) => {
                // Nobody else creates users: an invitation is of a user that exists
                if (isFree(oContext)) return;
                await guest(oContext!);
                throw APIError.from('FORBIDDEN', USER_ERRORS.invitationEmail);
              },
            },
          },
          account: {
            create: {
              before: async ({ userId }, oContext) => {
                // The first account of a user registers it; one already registered adds others, not with the link
                if (isFree(oContext)) return;
                const { context, path } = oContext!;
                const isAccepting = path === ACCEPT_PATH;
                if (!isAccepting && (await registered(context, [userId])).has(userId)) return;

                // With its own invitation, used once
                const { id } = await guest(oContext!);
                if (id !== userId) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationEmail);
                const oUsed = await context.internalAdapter.consumeVerificationValue(keyOf(id));
                if (!oUsed) throw APIError.from('FORBIDDEN', USER_ERRORS.invitationRequired);
              },
            },
          },
          verification: {
            create: {
              before: async ({ identifier, value }, oContext) => {
                // A user not registered gets no link to reset a password, with the answer of an email without a user
                if (isFree(oContext) || !identifier.startsWith('reset-password:')) return;
                if (!(await registered(oContext!.context, [value])).has(value)) return false;
              },
            },
          },
        },
      },
    }),
  };
}
