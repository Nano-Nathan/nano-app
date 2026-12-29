import type { BetterAuthOptions } from 'better-auth';
import type { Direction, NanoObject } from '@nano-app/core';
import type { DatabaseOptions } from './database';

/** Better Auth options, with how its tables are applied and the default order of its lists */
export type AuthOptions = Omit<BetterAuthOptions, 'database'> & {
  /** How its tables are applied at startup: `migrate` or `push`. Defaults to `{ push: true }` */
  database?: DatabaseOptions;
  /** Default order of its lists: `users` by one of their fields */
  orderBy?: { users?: NanoObject<Direction> };
};
