import { z } from 'zod';

/** Email of the initial admin until its first sign-in, unless the app sets another */
export const INITIAL_EMAIL = 'admin@nano-app.com';

/** How long an invitation lasts: 7 days */
export const INVITATION_AGE = 7 * 24 * 60 * 60 * 1000;

/** How long the link that confirms an email lasts: 1 hour */
export const CONFIRMATION_AGE = 60 * 60 * 1000;

/** Length of the token of a link */
export const TOKEN_LENGTH = 32;

/** Endpoints an initial admin may call before its setup */
export const SETUP_PATHS = [
  '/get-session',
  '/sign-in/email',
  '/sign-out',
  '/setup',
  '/setup/confirm',
];

/** Body of an invitation: the role, the email it is for, and the page of its link */
export const INVITE_BODY = z.object({
  role: z.string(),
  email: z.email().toLowerCase().optional(),
  redirectTo: z.url(),
});

/** Body of the setup: the new password, the real email, and the page of its link */
export const SETUP_BODY = z.object({
  password: z.string(),
  email: z.email().toLowerCase(),
  redirectTo: z.url(),
});

/** Body that confirms an email: the token of its link */
export const CONFIRM_BODY = z.object({ token: z.string() });

/** Failures of the invitations and the setup, each answered as `nano.auth.<code>` */
export const USER_ERRORS = {
  forbidden: { code: 'FORBIDDEN', message: 'Not allowed' },
  roleNotFound: { code: 'ROLE_NOT_FOUND', message: 'The role does not exist' },
  userExists: { code: 'USER_ALREADY_EXISTS', message: 'User already exists' },
  invitationRequired: { code: 'INVITATION_REQUIRED', message: 'A valid invitation is needed' },
  invitationEmail: { code: 'INVITATION_EMAIL', message: 'The invitation is for another email' },
  setupRequired: { code: 'SETUP_REQUIRED', message: 'The first sign-in is not complete' },
  samePassword: { code: 'SAME_PASSWORD', message: 'The password must change' },
  passwordTooShort: { code: 'PASSWORD_TOO_SHORT', message: 'Password too short' },
  passwordTooLong: { code: 'PASSWORD_TOO_LONG', message: 'Password too long' },
  invalidToken: { code: 'INVALID_TOKEN', message: 'Invalid token' },
};
