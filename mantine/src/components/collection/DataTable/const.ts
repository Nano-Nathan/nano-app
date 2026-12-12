import { token, TOKENS } from '../../../const';
import type { FormField } from '@nano-app/controllers';

/** The grid's columns of some fields: each as wide as its longest cell, sharing what is left */
export function columns(aFields: FormField[]): string {
  return `repeat(${aFields.length}, minmax(max-content, 1fr))`;
}

/** The least width of a column of a type of field, text's for a type without one */
export function columnWidth(sType: string = 'text'): string {
  // The token of its type, else the one of text
  const sToken = `column-${sType}`;
  const sName = (sToken in TOKENS ? sToken : 'column-text') as keyof typeof TOKENS;
  return token(sName);
}

/** The value of `aria-sort` of each direction of a column's sort */
export const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** The side a column aligns its texts to: a number's at the right, so its digits line up */
export function align(oField: FormField): 'right' | undefined {
  return oField.type === 'number' ? 'right' : undefined;
}
