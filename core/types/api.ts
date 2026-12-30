import type { NanoObject } from './objects';

/** How a message shows: `success` and `error` by its result, `info` and `warning` when the backend says so */
export type MessageType = 'success' | 'info' | 'warning' | 'error';

/** API response */
export type ApiResponse<T = any> = {
  status?: number;
  success?: boolean;
  result?: T;
  message?: string;
  /** How its message shows; without it, by `success` */
  type?: MessageType;
};

/** Promise of an API response, what a handler returns */
export type ApiPromise<T = any> = Promise<ApiResponse<T>>;

/** Direction of a sort */
export type Direction = 'asc' | 'desc';

/** A value a filter compares */
type FilterValue = string | number | boolean;

/** Filter of a field in a `QUERY`: a value it equals, or its operators; `ilike` as `%x%` */
export type Filter =
  | FilterValue
  | (Partial<Record<'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte', FilterValue>> & {
      in?: string[] | number[];
      ilike?: string;
    });

/** Type of a field of a model, as its source gives it */
export type FieldType = 'string' | 'number' | 'boolean' | 'date' | 'json';

/** A field of a model, as `fields` of a list answers it: its name, its type, for an enum its values and, for a date without time, `day` */
export type ModelField = { name: string; type: FieldType; options?: string[]; day?: boolean };

/** What the user of a session may do: per path of a route, `true` on each action it is granted; a missing one is not */
export type Access = NanoObject<NanoObject<true>>;

/** Query parameters, sent as the JSON body of a `QUERY` request */
export type QueryParams = {
  /** Drizzle's relational filter: `{ title: { like: 'a%' } }` */
  where?: NanoObject;
  /** Columns to answer: `{ id: true, title: true }` */
  columns?: NanoObject<boolean>;
  /** Drizzle's related rows to answer with each one: `{ user: { columns: { name: true } } }` */
  with?: NanoObject;
  orderBy?: NanoObject<Direction>;
  limit?: number;
  offset?: number;
};
