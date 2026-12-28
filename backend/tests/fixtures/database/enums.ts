import { pgEnum, pgTable, serial } from 'drizzle-orm/pg-core';

/** An enum two columns use */
export const status = pgEnum('status', ['open', 'closed']);

/** Tasks, with their enums */
export const task = pgTable('task', {
  id: serial().primaryKey(),
  before: status().notNull(),
  after: status().array(),
});
