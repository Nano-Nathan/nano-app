import type { BetterAuthOptions } from 'better-auth';
import type { Direction, NanoObject } from '@nano-app/core';
import type { DatabaseOptions } from './database';

/** The first user of an app, which registers with its invitation as any other */
export type InitialAdmin = {
  /** Its real email, from the environment; without one it is not created */
  email?: string;
};

/** Options of the invitations */
export type InvitationOptions = {
  /** Url of the login their links open (`https://app.com/login`) */
  login: string;
  /** Mails the link of an invitation; without it the link is only answered */
  sendInvitation?: (data: { email: string; role: string; url: string }) => Promise<void>;
};

/** Better Auth options, with the standard users, how its tables are applied and the default order of its lists */
export type AuthOptions = Omit<BetterAuthOptions, 'database'> & {
  /** How its tables are applied at startup: `migrate` or `push`. Defaults to `{ push: true }` */
  database?: DatabaseOptions;
  /** Default order of its lists: `users` by one of their fields */
  orderBy?: { users?: NanoObject<Direction> };
  /** The admin created and invited at startup when there are no users; none by default. It needs `invitations.sendInvitation` */
  admin?: InitialAdmin;
  /** Users register only with the invitation of an admin; anyone signs up by default */
  invitations?: InvitationOptions;
};
