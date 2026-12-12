import { sql } from 'drizzle-orm';
import { pgView, text } from 'drizzle-orm/pg-core';
import { AUTH_NAME } from './const';

/** Better Auth's users as a view of the app, read only: in its schema and relations, a row shows its user by its id (`r.one.authUser`) */
export const authUser = pgView('auth_user', { id: text().primaryKey(), name: text().notNull() }).as(
  sql`select id, name from ${sql.identifier(`nano_${AUTH_NAME}`)}."user"`,
);
