import type { NanoObject } from '@nano-app/core/types/objects';
import type { FieldKind, Range } from './types/field';

/** The start in ISO of a `YYYY-MM-DD` day in the user's time zone, moved some days */
function day(sDay: string, iDays: number): string {
  const [iYear, iMonth, iDate] = sDay.split('-').map(Number);
  return new Date(iYear, iMonth - 1, iDate + iDays).toISOString();
}

/** Key of the text an item of a field's options shows, unless `options.label` says another */
export const OPTION_LABEL = 'name';

/** A text filters by `ilike` `%text%` */
const TEXT: FieldKind = { where: (sText: string) => ({ ilike: `%${sText}%` }), placeholder: true };

/** Each type of field: its parse, its filter and whether its placeholder is its own; a type without an entry is a text */
export const FIELD_TYPES: NanoObject<FieldKind> = {
  text: TEXT,
  email: TEXT,
  password: TEXT,
  number: {
    // The text of a number as a number
    parse: oInput => {
      const iNumber = Number(oInput);
      return String(iNumber) === oInput ? iNumber : oInput;
    },
    where: ({ from, to }: Range<number>) => ({ gte: from, lte: to }),
    filter: 'numbers',
    placeholder: true,
  },
  select: { where: aValues => ({ in: aValues }), filter: 'checks', placeholder: true },
  // Both marked is not filtering
  switch: { where: aValues => (aValues.length === 1 ? aValues[0] : undefined), filter: 'checks' },
  // The whole day of `to`: up to the start of the next one, or itself in a column without time
  date: {
    // A day of a column with time is its start for the user
    parse: (oInput, oField) => (oField?.day === false ? day(String(oInput), 0) : oInput),
    where: ({ from, to }: Range<string>, oField) =>
      oField.day ? { gte: from, lte: to } : { gte: from && day(from, 0), lt: to && day(to, 1) },
    filter: 'dates',
    placeholder: true,
  },
};
