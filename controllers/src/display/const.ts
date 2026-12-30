import type { NanoObject } from '@nano-app/core/types/objects';
import type { FormField } from '../types/field';

/** Query of the columns of a table: their names, without rows */
export const FIELDS_QUERY = { fields: true, limit: 0 };

/** The column of a row's user (`userId`): chosen from the app's users, its name read with the row through `authUser` of `@nano-app/backend/drizzle` as the relation `user` */
export const USER_COLUMN: FormField = {
  name: 'userId',
  label: 'nano.label.userId',
  type: 'select',
  options: { path: '/auth/users' },
  relation: 'user',
};

/** Columns of a table the backend fills (`nanoTable`, Better Auth): out of its form */
export const FILLED = ['id', 'createdAt', 'updatedAt'];

/** Key that opens the form of a row of a table, as a click does */
export const OPEN_KEY = 'Enter';

/** Type of the form field of each type of a model's field; text for the rest, select for an enum */
export const MODEL_TYPES: NanoObject<string> = {
  number: 'number',
  boolean: 'switch',
  date: 'date',
};
