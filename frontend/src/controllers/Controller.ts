import { LOCALE_COOKIE, LOCALE_MAX_AGE } from '../const';
import { text } from '../utils/texts';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { ComponentContext } from '../types/component';

/** Logic of a view: methods on the props, the stores, the router and the path, extended by the app */
export default class Controller {
  /** Props of the view, as of the last render on screen */
  public props: ComponentContext['props'];
  /** Stores of the app */
  public readonly stores: ComponentContext['stores'];
  /** Next's router */
  public readonly router: ComponentContext['router'];
  /** Path of the page (`/dashboard`), without the query, as of this render */
  public pathname: ComponentContext['pathname'];
  /** What the user of the page's session may do, as of this render */
  public access: ComponentContext['access'];
  /** The text of a value by its type, the app's `Formatter` */
  public readonly formatter: ComponentContext['formatter'];

  /** Takes the view's context and binds every method, so a view can pass one alone */
  constructor(oContext: ComponentContext) {
    // Takes the context of the view
    this.props = oContext.props;
    this.stores = oContext.stores;
    this.router = oContext.router;
    this.pathname = oContext.pathname;
    this.access = oContext.access;
    this.formatter = oContext.formatter;

    // Binds each method once, the last override of each name first
    const oSelf: NanoObject = this;
    for (
      let oProto = Object.getPrototypeOf(this);
      oProto !== Controller.prototype;
      oProto = Object.getPrototypeOf(oProto)
    ) {
      for (const sName of Object.getOwnPropertyNames(oProto)) {
        const oValue = Object.getOwnPropertyDescriptor(oProto, sName)?.value;
        const isSkipped = sName === 'constructor' || typeof oValue !== 'function';
        if (isSkipped || Object.hasOwn(this, sName)) continue;
        oSelf[sName] = oSelf[sName].bind(this);
      }
    }
  }

  /** The text of a key (`nano.login.title`) in the locale at `/locale` of the app store (`en` by default), else in its language; without one the fallback, `i18n.<key>` by default */
  public text(sKey: string, sFallback?: string): string {
    return text(this.stores.app, sKey, sFallback);
  }

  /** Switches the locale of the texts, kept in a cookie for the next visits */
  public setLocale(sLocale: string): void {
    this.stores.app.set('/locale', sLocale);
    document.cookie = `${LOCALE_COOKIE}=${sLocale}; path=/; max-age=${LOCALE_MAX_AGE}; samesite=lax`;
    document.documentElement.lang = sLocale;
  }

  /** Whether the user may do an action (`create`) on the route of a path (`/notes`); any outside a page of `createPage`, as the backend without auth */
  public can(sPath: string, sAction: string): boolean {
    if (!this.access) return true;
    return this.access[sPath]?.[sAction] ?? false;
  }

  /** Runs once when the view mounts, never on the server */
  public onMount(): void {}

  /** Runs once when the view unmounts */
  public onUnmount(): void {}
}
