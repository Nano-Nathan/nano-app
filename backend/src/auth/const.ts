import { z } from 'zod';

/** How long an invitation lasts: 7 days */
export const INVITATION_AGE = 7 * 24 * 60 * 60 * 1000;

/** Length of the random part of the token of an invitation, before the id of its user */
export const TOKEN_LENGTH = 64;

/** Endpoint of Better Auth that accepts an invitation with a password */
export const ACCEPT_PATH = '/accept-invitation';

/** Body that accepts an invitation: its token, the email it is for, the password and the name, and any other field of the user */
export const ACCEPT_BODY = z.looseObject({
  invitation: z.string(),
  email: z.email().toLowerCase(),
  password: z.string(),
  name: z.string().trim().min(1),
});

/** Failures of the invitations, each answered as `nano.auth.<code>` */
export const USER_ERRORS = {
  invitationRequired: { code: 'INVITATION_REQUIRED', message: 'A valid invitation is needed' },
  invitationEmail: { code: 'INVITATION_EMAIL', message: 'The invitation is for another email' },
  passwordTooShort: { code: 'PASSWORD_TOO_SHORT', message: 'Password too short' },
  passwordTooLong: { code: 'PASSWORD_TOO_LONG', message: 'Password too long' },
};
