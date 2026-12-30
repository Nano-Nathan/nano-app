import type { NanoObject } from '@nano-app/core/types/objects';

/** Values of a login form: the email and the password, and any other field it has */
export type LoginValues = NanoObject & {
  email: string;
  password: string;
};

/** Values of an invitation: the role and, optionally, the email it is for */
export type InviteValues = NanoObject & {
  role: string;
  email?: string;
};

/** Mode of a login: sign in, sign up, ask a link to reset the password, set a new one, accept an invitation, or the first sign-in of the initial admin (its setup, and the link that confirms its email) */
export type LoginMode = 'signIn' | 'signUp' | 'forgot' | 'reset' | 'accept' | 'setup' | 'confirm';
