import { token, TOKENS } from '../../../const';
import type { FormField } from '@nano-app/controllers';

/** The grid's columns of some fields: each as wide as its content, at least the width of its type (text's for a type without one), sharing what is left */
export function columns(aFields: FormField[]): string {
  return aFields
    .map(({ type = 'text' }) => {
      // The token of its type, else the one of text
      const sToken = `column-${type}`;
      const sName = (sToken in TOKENS ? sToken : 'column-text') as keyof typeof TOKENS;
      return `minmax(${token(sName)}, auto)`;
    })
    .join(' ');
}
