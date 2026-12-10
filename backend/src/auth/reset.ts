import type { BetterAuthOptions } from 'better-auth';

/** Options of Better Auth's email and password */
type EmailAndPassword = BetterAuthOptions['emailAndPassword'];

/** Email and password with the reset link straight to the frontend's page (`<redirectTo>?token=`), not through the backend */
export default function reset(oOptions: EmailAndPassword): EmailAndPassword {
  // Nothing to change without a reset mail
  const fnSend = oOptions?.sendResetPassword;
  if (!fnSend) return oOptions;

  // The page the frontend asked, with the token of the link
  return {
    ...oOptions,
    sendResetPassword: (oData, oRequest) => {
      const sPage = new URL(oData.url).searchParams.get('callbackURL');
      return fnSend({ ...oData, url: `${sPage}?token=${oData.token}` }, oRequest);
    },
  };
}
