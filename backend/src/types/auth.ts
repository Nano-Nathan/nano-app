import type { BetterAuthOptions } from 'better-auth';
import type { Direction, NanoObject } from '@nano-app/core';
import type { DatabaseOptions } from './database';

/** The first user of an app, which changes its password and its email at its first sign-in */
export type InitialAdmin = {
  /** Its first password, from the environment; without one it is not created */
  password?: string;
  /** Its email until the first sign-in. Defaults to `admin@nano-app.com` */
  email?: string;
  /** Mails the link that confirms its real email */
  sendConfirmation: (data: { email: string; url: string }) => Promise<void>;
};

/** Options of the invitations */
export type InvitationOptions = {
  /** Mails the link of an invitation with an email; without it the link is only answered */
  sendInvitation?: (data: { email: string; role: string; url: string }) => Promise<void>;
};

/** Better Auth options, with the standard users, how its tables are applied and the default order of its lists */
export type AuthOptions = Omit<BetterAuthOptions, 'database'> & {
  /** How its tables are applied at startup: `migrate` or `push`. Defaults to `{ push: true }` */
  database?: DatabaseOptions;
  /** Default order of its lists: `users` by one of their fields */
  orderBy?: { users?: NanoObject<Direction> };
  /** The admin created at startup when there are no users; none by default */
  admin?: InitialAdmin;
  /** Sign-up only with an invitation of an admin (`{}` turns it on); open by default */
  invitations?: InvitationOptions;
};
