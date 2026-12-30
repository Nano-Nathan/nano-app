import { admin } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';
import type { AuthOptions } from '../../../src/types/auth';

/** Better Auth options with the initial admin and the invitations, whose highest role is not `admin` */
const OPTIONS: AuthOptions = {
  emailAndPassword: { enabled: true },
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
