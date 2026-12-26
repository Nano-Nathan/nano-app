import { API_STORE_TYPE } from '@nano-app/core/const';

/** Type of a `*.store.ts` of UI state */
export const APP_STORE_TYPE = 'app';

/** Name of the api store always present, with its backend in `API_API_URL` */
export const API_NAME = 'api';

/** Locale of the app store's `/locale` when it has none */
export const DEFAULT_LOCALE = 'en';

/** Cookie of the locale the user chose, kept for a year */
export const LOCALE_COOKIE = 'nano-locale';
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

/** Whether the code runs on the server, where Next renders each component once for the HTML */
export const IS_SERVER = typeof window === 'undefined';

/** Error of a component outside the provider */
export const MISSING_PROVIDER =
  'A component has no stores. Wrap the root layout with NanoAppProvider.';

/** Text of a value that is missing or empty, in a cell or wherever the `Formatter` writes it */
export const EMPTY_TEXT = '-';

/** Global that `compiler.defineServer` replaces with each api store and its URL's env var. Read as `NANO_APP_BACKENDS`, literal */
export const BACKENDS_DEFINE = 'NANO_APP_BACKENDS';

/** Class of each store type, in the file `withNanoApp` writes */
export const STORE_CLASSES = { [APP_STORE_TYPE]: 'Store', [API_STORE_TYPE]: 'ApiStore' };

/** File `withNanoApp` writes in the app with the type of each store */
export const TYPES_FILE = 'nano-app-env.d.ts';

/** Base path of the proxy: `/api/<store>/<path>` goes to the backend of the store */
export const PROXY_PATH = '/api';

/** A day without time (`2026-12-11`), as a `date` column answers it */
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
