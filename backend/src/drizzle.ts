import { sql } from 'drizzle-orm';
import { pgTable, pgView, text, timestamp } from 'drizzle-orm/pg-core';
import { AUTH_NAME } from './const';
import type { NanoObject } from '@nano-app/core';
import type {
  AnyPgColumnBuilder,
  PgBuildColumns,
  PgBuildExtraConfigColumns,
  PgTableExtraConfigValue,
  PgTableWithColumns,
} from 'drizzle-orm/pg-core';

/** When a row was created and last updated, by the clock of the database */
const TIMESTAMPS = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => sql`now()`),
};

/** Better Auth's users as a view of the app, read only: in its schema and relations, a row shows its user by its id (`r.one.authUser`) */
export const authUser = pgView('auth_user', { id: text().primaryKey(), name: text().notNull() }).as(
  sql`select id, name from ${sql.identifier(`nano_${AUTH_NAME}`)}."user"`,
);

/** Drizzle's `pgTable` with `createdAt` and `updatedAt`, which Drizzle sets on each update */
export function nanoTable<Name extends string, Columns extends NanoObject<AnyPgColumnBuilder>>(
  sName: Name,
  oColumns: Columns,
  fnExtra?: (
    oTable: PgBuildExtraConfigColumns<Columns & typeof TIMESTAMPS>,
  ) => PgTableExtraConfigValue[],
): PgTableWithColumns<{
  name: Name;
  schema: undefined;
  columns: PgBuildColumns<Name, Columns & typeof TIMESTAMPS>;
  dialect: 'pg';
  isAlias: false;
}> {
  return pgTable(sName, { ...oColumns, ...TIMESTAMPS }, fnExtra);
}
