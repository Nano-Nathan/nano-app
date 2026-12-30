import {
  CONFIRM_BODY,
  CONFIRMATION_AGE,
  INITIAL_EMAIL,
  SETUP_BODY,
  SETUP_PATHS,
  TOKEN_LENGTH,
  USER_ERRORS,
} from '../const';
import link from '../link';
import { failure } from './contract';
import type { BetterAuthPlugin } from 'better-auth';
import type { InitialAdmin } from '../../types/auth';

/** The email of the initial admin until its setup, lowercase as Better Auth keeps it */
export function initialEmail({ email }: InitialAdmin): string {
  return (email || INITIAL_EMAIL).toLowerCase();
}

/** Plugin of Better Auth that closes everything to the initial admin until it has its own password and email */
export default async function setup(oInitial: InitialAdmin): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const {
    APIError,
    createAuthEndpoint,
    createAuthMiddleware,
    getSessionFromCtx,
    sensitiveSessionMiddleware,
  } = await import('better-auth/api');
  const { setSessionCookie } = await import('better-auth/cookies');
  const { generateRandomString } = await import('better-auth/crypto');
  const { password, sendConfirmation } = oInitial;
  const sInitial = initialEmail(oInitial);

  // Only a session whose setup is pending
  const fnPending = createAuthMiddleware(async oContext => {
    const oSession = await getSessionFromCtx(oContext);
    if (oSession?.user.email !== sInitial) throw APIError.from('FORBIDDEN', USER_ERRORS.forbidden);
  });

  return {
    id: 'nano-app-setup',
    hooks: {
      before: [
        {
          // Every request to an endpoint out of the setup
          matcher: oContext =>
            Boolean(oContext.request) && !SETUP_PATHS.includes(oContext.path ?? ''),
          handler: createAuthMiddleware(async oContext => {
            const oSession = await getSessionFromCtx(oContext);
            // Answered here as an ApiResponse: the hooks after an endpoint do not run
            if (oSession?.user.email === sInitial)
              throw new APIError('FORBIDDEN', failure(USER_ERRORS.setupRequired));
          }),
        },
      ],
    },
    endpoints: {
      setup: createAuthEndpoint(
        '/setup',
        { method: 'POST', body: SETUP_BODY, use: [sensitiveSessionMiddleware, fnPending] },
        async ({ body, context }) => {
          const { internalAdapter } = context;
          const { id } = context.session.user;

          // A new password, of the length Better Auth asks
          const { minPasswordLength, maxPasswordLength } = context.password.config;
          if (body.password.length < minPasswordLength)
            throw APIError.from('BAD_REQUEST', USER_ERRORS.passwordTooShort);
          if (body.password.length > maxPasswordLength)
            throw APIError.from('BAD_REQUEST', USER_ERRORS.passwordTooLong);
          if (body.password === password)
            throw APIError.from('BAD_REQUEST', USER_ERRORS.samePassword);

          // An email without a user, so never its own
          if (await internalAdapter.findUserByEmail(body.email))
            throw APIError.from('BAD_REQUEST', USER_ERRORS.userExists);

          // Changes the password; the email waits for its link
          await internalAdapter.updatePassword(id, await context.password.hash(body.password));
          const sToken = generateRandomString(TOKEN_LENGTH);
          await internalAdapter.createVerificationValue({
            identifier: `setup:${id}:${sToken}`,
            value: body.email,
            expiresAt: new Date(Date.now() + CONFIRMATION_AGE),
          });
          await sendConfirmation({
            email: body.email,
            url: link(body.redirectTo, { confirm: sToken }),
          });
          return { status: true };
        },
      ),
      confirmSetup: createAuthEndpoint(
        '/setup/confirm',
        { method: 'POST', body: CONFIRM_BODY, use: [sensitiveSessionMiddleware, fnPending] },
        async oContext => {
          const { internalAdapter, session } = oContext.context;
          const { id } = session.user;

          // The link of its own setup: an email written wrong gives nobody else the user
          const sKey = `setup:${id}:${oContext.body.token}`;
          const oUsed = await internalAdapter.consumeVerificationValue(sKey);
          if (!oUsed) throw APIError.from('BAD_REQUEST', USER_ERRORS.invalidToken);

          // Takes the email, and a new session instead of every one before
          const oUser = await internalAdapter.updateUser(id, {
            email: oUsed.value,
            emailVerified: true,
          });
          await internalAdapter.deleteUserSessions(id);
          const oSession = await internalAdapter.createSession(id);
          await setSessionCookie(oContext, { session: oSession, user: oUser });
          return { status: true };
        },
      ),
    },
  };
}
