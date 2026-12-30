import { createInsertSchema, createUpdateSchema } from 'drizzle-orm/zod';
import type { ZodType } from 'zod';
import type { FieldType, NanoObject } from '@nano-app/backend';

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
