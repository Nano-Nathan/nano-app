import { admin } from 'better-auth/plugins';
import type { AuthOptions } from '../../../src/types/auth';

/** Better Auth options of the tests, with its rate limit on */
const OPTIONS: AuthOptions = {
  // The reset link on the output, for the test to read it
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ url }) => {
      process.stdout.write(`RESET ${url}\n`);
    },
  },
  rateLimit: { enabled: true },
  // Roles of the admin plugin: every new user is an admin, with its default permissions
  plugins: [admin({ defaultRole: 'admin' })],
};

export default OPTIONS;
