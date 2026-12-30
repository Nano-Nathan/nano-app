import { createSchemaFactory } from 'drizzle-orm/zod';
import { z } from 'zod';
import type { ZodType } from 'zod';
import type { FieldType, NanoObject } from '@nano-app/backend';

/** A date from its ISO text, as a JSON brings it, with or without time; zod's own coercion takes `null` as 1970 */
const DATE = z.union([z.iso.datetime({ offset: true }), z.iso.date()]).pipe(z.coerce.date());

/** The schemas of a table, its dates from their text */
const { createInsertSchema, createUpdateSchema } = createSchemaFactory({
  zodInstance: { ...z, date: () => DATE },
});

/** Schema of the body of each write, from the columns of its table */
export const SCHEMAS: NanoObject<(oTable: any) => ZodType> = {
  create: createInsertSchema,
  update: createUpdateSchema,
};

/** Type of a field by the base of its column's `dataType` (`number int32`); a string by default */
export const FIELD_TYPES: NanoObject<FieldType> = {
  number: 'number',
  boolean: 'boolean',
  object: 'json',
  array: 'json',
};

/** Kinds of a column's `dataType` that hold a date (`object date`, `string timestamp`) */
export const DATE_KINDS = ['date', 'timestamp'];

/** Code of Postgres for a repeated unique value */
export const UNIQUE_VIOLATION = '23505';

/** Codes of Postgres for a reference to a record: the one a write names does not exist, or the one deleted is in use */
export const REFERENCE_VIOLATIONS = ['23503', '23001'];

/** Codes of Postgres for data it cannot take: a value of another type or out of range, a constraint, an operator its column lacks */
export const INVALID_DATA = /^(22|23)|^42883$/;
