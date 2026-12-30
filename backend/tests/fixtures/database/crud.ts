import { defineRelations } from 'drizzle-orm';
import { date, integer, pgSchema, serial, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Schema of the crud tests, exported so drizzle-kit creates it */
export const crudTest = pgSchema('crud_test');

/** Notes, each with its comments */
export const note = crudTest.table('note', {
  id: serial().primaryKey(),
  title: text().notNull().unique(),
});

/** Comments of a note, with a string id */
export const comment = crudTest.table('comment', {
  id: uuid().primaryKey().defaultRandom(),
  text: text().notNull(),
  noteId: integer()
    .notNull()
    .references(() => note.id, { onDelete: 'cascade' }),
});

/** Events of a note, which a note in use keeps, with a day and two times */
export const event = crudTest.table('event', {
  id: serial().primaryKey(),
  noteId: integer().references(() => note.id),
  day: date(),
  startsAt: timestamp({ withTimezone: true }).notNull(),
  endsAt: timestamp({ withTimezone: true }),
});

/** A table the app does not publish */
export const secret = crudTest.table('secret', { id: serial().primaryKey() });

/** Relations between notes and comments */
export const relations = defineRelations({ note, comment, event, secret }, r => ({
  note: { comments: r.many.comment() },
  comment: { note: r.one.note({ from: r.comment.noteId, to: r.note.id }) },
}));
