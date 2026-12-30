import { index, pgEnum, pgSchema, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { nanoTable } from '../../../src/drizzle';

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

/** Notes with their dates, listed by the last updated */
export const note = nanoTable(
  'note',
  { id: serial().primaryKey(), title: text().notNull() },
  oTable => [index('note_updated').on(oTable.updatedAt)],
);
