import { z } from 'zod';
import type { FormField } from '@nano-app/controllers';

/** Values of the look an app can change: each one reads the CSS variable `--nano-<name>` (set by the app, as in its `cssVariablesResolver`), else this default */
export const TOKENS = {
  /** Strength of the primary color behind the texts of the 404 */
  tint: '20%',
  /** Strength of the body over the ground in a card and a dialog: solid by default, glass under 100% (`70%`) */
  veil: '100%',
  /** Shadow of a card under its border: soft, to lift it off the ground */
  shadow: '0 1px 2px rgb(0 0 0 / 4%), 0 4px 14px rgb(0 0 0 / 4%)',
  /** Strength of the text's color on borders and lines */
  border: '15%',
  /** Strength of the text's color on a placeholder, on light */
  placeholder: '55%',
  /** Space between the letters of a title */
  'heading-spacing': '-0.02em',
  /** Room above the content of a dialog */
  'dialog-room': 'var(--mantine-spacing-xl)',
  /** Room below the content of a dialog, more as its last field has no label under it */
  'dialog-room-below': 'calc(var(--mantine-spacing-xl) * 1.5)',
  /** Least width of a table's column of each type of field; a longer content widens it */
  'column-text': '12rem',
  'column-email': '16rem',
  'column-number': '7rem',
  'column-date': '9rem',
  'column-select': '8rem',
  'column-switch': '8rem',
};

/** The value of a token: its CSS variable, else its default */
export function token(sName: keyof typeof TOKENS): string {
  return `var(--nano-${sName}, ${TOKENS[sName]})`;
}

/** Level of the title of each kind of thing, in the headings' scale: every title takes the size of its level */
export const HEADINGS = {
  page: 2,
  modal: 3,
  drawer: 3,
  brand: 3,
  notification: 5,
} as const;

/** A title of any kind: the text's color in the font and weight of the theme's headings, its letters a little closer; `Title` takes its size from its `order` */
export const HEADING = {
  fontFamily: 'var(--mantine-font-family-headings)',
  fontWeight: 'var(--mantine-heading-font-weight)',
  letterSpacing: token('heading-spacing'),
};

/** The style of the title of a kind of thing, at the size of its level */
export function heading(sKind: keyof typeof HEADINGS): typeof HEADING & { fontSize: string } {
  return { ...HEADING, fontSize: `var(--mantine-h${HEADINGS[sKind]}-font-size)` };
}

/** Class names the theme gives to Mantine's components and its rules (`NANO_CSS`) read */
export const NANO_CLASSES = { table: 'nano-table' };

/** CSS variable of the columns of a table's grid: `DataTable` sets it, the grid of the table reads it */
export const COLUMNS_VAR = '--nano-columns';

/** The theme's primary color, faint: the 404 behind its texts */
export const PRIMARY_TINT = `color-mix(in srgb, var(--mantine-primary-color-filled) ${token('tint')}, transparent)`;

/** The theme's primary color for texts and icons: its light color on light, its shade 4 on dark, where Mantine's is almost white */
export const PRIMARY_TEXT =
  'light-dark(var(--mantine-primary-color-light-color), var(--mantine-primary-color-4))';

/** The color of the text of each tone of a cell, a shade of a color of the app's theme with the contrast of WCAG on light and on dark: `negative` (an amount under zero) its red */
export const TONES: Record<string, string> = {
  negative: 'light-dark(var(--mantine-color-red-8), var(--mantine-color-red-4))',
};

/** Mantine color of each kind of notification */
export const NOTIFICATION_COLORS = {
  success: 'green',
  error: 'red',
  info: 'blue',
  warning: 'yellow',
};

/** Each login mode: whether it signs in or up (`entry`), the keys of its texts, and the mode its link goes to, if any */
export const LOGIN_MODES = {
  signIn: {
    entry: true,
    subtitle: 'subtitle',
    submit: 'submit',
    question: 'noAccount',
    link: 'register',
    to: 'signUp',
  },
  signUp: {
    entry: true,
    subtitle: 'subtitle',
    submit: 'register',
    question: 'haveAccount',
    link: 'submit',
    to: 'signIn',
  },
  forgot: {
    entry: false,
    subtitle: 'forgotSubtitle',
    submit: 'sendLink',
    question: 'remembered',
    link: 'submit',
    to: 'signIn',
  },
  reset: {
    entry: false,
    subtitle: 'resetSubtitle',
    submit: 'changePassword',
    question: 'remembered',
    link: 'submit',
    to: 'signIn',
  },
  accept: {
    entry: false,
    subtitle: 'acceptSubtitle',
    submit: 'register',
    question: 'haveAccount',
    link: 'submit',
    to: 'signIn',
  },
  setup: {
    entry: false,
    subtitle: 'setupSubtitle',
    submit: 'continue',
    question: undefined,
    link: undefined,
    to: undefined,
  },
  confirm: {
    entry: false,
    subtitle: 'confirmSubtitle',
    submit: 'confirmEmail',
    question: 'wrongEmail',
    link: 'changeEmail',
    to: 'setup',
  },
} as const;

/** Fields of the login: the email and the password, their labels and messages keys of the texts */
export const LOGIN_FIELDS: FormField[] = [
  {
    name: 'email',
    label: 'nano.login.email',
    type: 'email',
    validation: z.email('nano.form.invalidEmail'),
  },
  {
    name: 'password',
    label: 'nano.login.password',
    type: 'password',
    validation: z.string('nano.form.required'),
  },
];

/** Field of the mode that asks a reset link: the email of the login */
export const FORGOT_FIELDS: FormField[] = [LOGIN_FIELDS[0]];

/** Field of the mode that sets a new password */
export const RESET_FIELDS: FormField[] = [{ ...LOGIN_FIELDS[1], label: 'nano.login.newPassword' }];

/** Fields of the first sign-in of the initial admin: its real email and its new password */
export const SETUP_FIELDS: FormField[] = [
  { ...LOGIN_FIELDS[0], label: 'nano.login.realEmail' },
  ...RESET_FIELDS,
];

/** Fields of an invitation: the role, one of the backend's, and the email, which may stay empty */
export const INVITE_FIELDS: FormField[] = [
  {
    name: 'role',
    label: 'nano.invite.role',
    type: 'select',
    options: { path: '/auth/roles' },
    validation: z.string('nano.form.required'),
  },
  {
    name: 'email',
    label: 'nano.invite.email',
    type: 'email',
    validation: z.email('nano.form.invalidEmail').optional(),
  },
];
