import { DEFAULT_LOCALE } from '../const';
import type Store from '../stores/Store';

/** The locale at `/locale` of the app store, `en` by default */
export function locale(oApp: Store): string {
  return oApp.get('/locale') ?? DEFAULT_LOCALE;
}

/** The text of a key (`nano.login.title`) in the app store's locale; `i18n.<key>` without one */
export function text(oApp: Store, sKey: string): string {
  return oApp.get(`/i18n/${locale(oApp)}/${sKey}`) ?? `i18n.${sKey}`;
}
