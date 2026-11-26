import type { NanoObject } from '@nano-app/core/types/objects';

/** Query of the columns of a table: their names, without rows */
export const FIELDS_QUERY = { fields: true, limit: 0 };

/** Key that opens the form of a row of a table, as a click does */
export const OPEN_KEY = 'Enter';

/** Type of the form field of each type of a model's field; text for the rest, select for an enum */
export const MODEL_TYPES: NanoObject<string> = {
  number: 'number',
  boolean: 'switch',
  date: 'date',
};
