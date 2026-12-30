import type { ZodType } from 'zod';
import type { Filter } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';

/** A field a view shows: its key, its label and how its value reads */
export type Field = {
  /** Key of its value (`email`) */
  name: string;
  /** Key of the text of its label (`form.email`) */
  label?: string;
  /** What the view shows of the value kept (`1234` → `$1.234`) */
  format?(value: any): unknown;
  /** Method of the app's `Formatter` that writes it in a cell (`money`); its `type` by default */
  display?: string;
};

/** A field of a form's config; the keys the field does not use pass as is to its view */
export type FormField = NanoObject &
  Field & {
    /** Type of its view (`text` by default); a `number` keeps its text as a number */
    type?: string;
    /** Rules of its value, a zod schema (`z.email()`); a rule between fields goes in the `onSubmit` of the form */
    validation?: ZodType;
    /** What to keep of what the view gives `change` (`$1.234` → `1234`), instead of the default */
    parse?(input: any): unknown;
    /** Key of the text of its placeholder; by default the one of its type (`nano.form.placeholder.email`) */
    placeholder?: string;
    /** Items of a select, read from its api store */
    options?: FieldOptions;
    /** `false` keeps it only as a column of a table, out of its form */
    form?: boolean;
    /** Relation of its table that brings the item of its value (`user` for `userId`): its table reads the item's `options.label` with each row */
    relation?: string;
    /** `true` leaves it out of its table until the user shows it */
    hidden?: boolean;
    /** Whether a date is a day without time, as its table's model says; `false` keeps the start of the day picked */
    day?: boolean;
    /** Width of its column in a table (`20rem`); the one of its type by default */
    width?: string;
  };

/** Items of a select: a path of the api store of its controller or fixed values, and the keys of each item it shows */
export type FieldOptions = {
  /** Path of the items (`/roles`) */
  path?: string;
  /** Fixed values, each its own value and text (`['admin', 'user']`), instead of a path */
  values?: string[];
  /** Key of the value an item keeps, `id` by default */
  value?: string;
  /** Key of the text an item shows, `name` by default */
  label?: string;
};

/** An option of a field: the value it keeps and the text it shows */
export type Choice = { value: unknown; label: string };

/** How a column filters its rows: by the choices marked, between two numbers or days, or by a text */
export type FilterType = 'checks' | 'numbers' | 'dates' | 'search';

/** What a type of field does: how it keeps what its view gives, how it filters a list and whether it has a placeholder of its own */
export type FieldKind = {
  /** What to keep of what its view gives, when it is not kept as is */
  parse?(input: unknown, field?: FormField): unknown;
  /** crud's filter of a value of the field */
  where(value: any, field: FormField): Filter;
  /** How its column filters, when it is not by a text */
  filter?: FilterType;
  /** Whether its placeholder is its own text (`nano.form.placeholder.<type>`), not the one of text */
  placeholder?: boolean;
};

/** Value of the filter of a number or a date: its bounds, each optional */
export type Range<T = unknown> = { from?: T; to?: T };
