import { admin } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';
import type { AuthOptions } from '../../../src/types/auth';

// The tokens of Google come from the server of the test
const fnFetch = globalThis.fetch;
globalThis.fetch = (oInput, oInit) => {
  const isGoogle = String(oInput) === 'https://oauth2.googleapis.com/token';
  return fnFetch(isGoogle ? process.env.GOOGLE_URL! : oInput, oInit);
};

/** Better Auth options with Google, the initial admin and the invitations, whose highest role is not `admin` */
const OPTIONS: AuthOptions = {
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url }) => {
      process.stdout.write(`RESET ${user.email} ${url}\n`);
    },
  },
  socialProviders: { google: { clientId: 'nano', clientSecret: 'secret' } },
  plugins: [
    admin({
      adminRoles: ['trainer'],
      defaultRole: 'student',
      roles: { trainer: adminAc, student: userAc },
    }),
  ],
  // Each link on the output, for the test to read it
  admin: {
    password: process.env.INITIAL_PASSWORD,
    sendConfirmation: async ({ email, url }) => {
      process.stdout.write(`CONFIRM ${email} ${url}\n`);
    },
  },
  invitations: {
    sendInvitation: async ({ email, role, url }) => {
      process.stdout.write(`INVITE ${email} ${role} ${url}\n`);
    },
  },
};

export default OPTIONS;
