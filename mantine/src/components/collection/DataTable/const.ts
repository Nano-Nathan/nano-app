import { token, TOKENS } from '../../../const';
import type { FormField } from '@nano-app/controllers';

/** The grid's columns of some fields: each at least its `width`, else the width of its type (text's for a type without one), sharing what is left */
export function columns(aFields: FormField[]): string {
  return aFields
    .map(({ type = 'text', width }) => {
      // The token of its type, else the one of text
      const sToken = `column-${type}`;
      const sName = (sToken in TOKENS ? sToken : 'column-text') as keyof typeof TOKENS;
      return `minmax(${width ?? token(sName)}, 1fr)`;
    })
    .join(' ');
}

/** The value of `aria-sort` of each direction of a column's sort */
export const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** The side a column aligns its texts to: a number's at the right, so its digits line up */
export function align(oField: FormField): 'right' | undefined {
  return oField.type === 'number' ? 'right' : undefined;
}
