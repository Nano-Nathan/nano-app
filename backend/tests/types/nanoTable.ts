import { defineRelations } from 'drizzle-orm';
import { index, integer, serial, text } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import { nanoTable } from '../../src/drizzle';

// Type tests: `tsc` fails when a line marked `@ts-expect-error` stops being an error

const note = nanoTable('note', { id: serial().primaryKey(), title: text().notNull() });
const comment = nanoTable(
  'comment',
  { id: serial().primaryKey(), noteId: integer().references(() => note.id) },
  oTable => [
    index().on(oTable.noteId, oTable.createdAt),
    // @ts-expect-error an index takes only the columns of its table
    index().on(oTable.missing),
  ],
);

// A row has its columns and its dates, and an insert needs only its own
const oRow = {} as typeof note.$inferSelect;
export const aRow: [number, string, Date, Date] = [
  oRow.id,
  oRow.title,
  oRow.createdAt,
  oRow.updatedAt,
];
export const oInsert: typeof note.$inferInsert = { title: 'a' };
// @ts-expect-error a row has only the columns of its table
void oRow.missing;
// @ts-expect-error an insert needs the columns without a default
export const oInvalid: typeof note.$inferInsert = {};

// Its relations read the related rows with their dates
const relations = defineRelations({ note, comment }, r => ({
  comment: { note: r.one.note({ from: r.comment.noteId, to: r.note.id }) },
}));
const db = drizzle('', { relations });
export const fnRead = async (): Promise<Date | undefined> =>
  (await db.query.comment.findFirst({ with: { note: true } }))?.note?.updatedAt;
