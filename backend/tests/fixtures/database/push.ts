import { pgEnum, pgSchema, pgTable, serial } from 'drizzle-orm/pg-core';

/** An enum two columns use */
export const status = pgEnum('status', ['open', 'closed']);

/** Tasks, with their enums */
export const task = pgTable('task', {
  id: serial().primaryKey(),
  before: status().notNull(),
  after: status().array(),
});

/** A Postgres schema of the app */
export const archive = pgSchema('archive');

/** An enum of that schema */
export const reason = archive.enum('reason', ['done', 'dropped']);

/** Archived tasks, in that schema */
export const archivedTask = archive.table('archived_task', {
  id: serial().primaryKey(),
  reason: reason().notNull(),
});
