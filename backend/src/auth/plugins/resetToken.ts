import { RESET_BODY, RESET_PATH, USER_ERRORS } from '../const';
import type { BetterAuthPlugin } from 'better-auth';

/** Plugin of Better Auth that says whether the link of a reset still works, before its form */
export default async function resetToken(): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { APIError, createAuthEndpoint } = await import('better-auth/api');

  return {
    id: 'nano-app-reset-token',
    endpoints: {
      checkResetToken: createAuthEndpoint(
        RESET_PATH,
        { method: 'POST', body: RESET_BODY },
        async ({ body, context }) => {
          const sKey = `reset-password:${body.token}`;
          const oToken = await context.internalAdapter.findVerificationValue(sKey);
          if (!oToken || oToken.expiresAt < new Date())
            throw APIError.from('BAD_REQUEST', USER_ERRORS.invalidToken);
          return { status: true };
        },
      ),
    },
  };
}
