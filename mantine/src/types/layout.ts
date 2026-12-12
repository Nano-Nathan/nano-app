import type { MantineColorScheme, MantineProviderProps } from '@mantine/core';
import type { Formatter } from '@nano-app/frontend';
import type { NotificationsOptions } from './notifications';

/** Options of `createLayout`, grouped by the component they reach */
export type LayoutOptions = {
  /** Language of the html (`es`) */
  lang: string;
  /** ISO 4217 code of the app's money (`ARS`): the currency of an amount whose row has none */
  currency?: string;
  /** Classes of the html: those of `next/font` with `variable`, so the fonts load with the page and the theme reads them (`var(--font-text)`) */
  className?: string;
  /** Color scheme until the user picks one: `light`, `dark` or `auto` (the system's, by default) */
  colorScheme?: MantineColorScheme;
  /** Props of `MantineProvider` (`theme`…); the color scheme is `colorScheme` */
  provider?: Omit<MantineProviderProps, 'children' | 'defaultColorScheme' | 'forceColorScheme'>;
  /** Props of Mantine's `Notifications` (`position`, `autoClose`, `limit`…) */
  notifications?: NotificationsOptions;
  /** The app's subclass of `Formatter`, from a `'use client'` file; the framework's by default */
  formatter?: typeof Formatter;
};
