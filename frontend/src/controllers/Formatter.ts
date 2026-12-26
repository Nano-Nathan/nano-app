import { DAY_PATTERN, EMPTY_TEXT } from '../const';
import { locale, text } from '../utils/texts';
import type { NanoObject } from '@nano-app/core/types/objects';
import type Store from '../stores/Store';

/** The text of a value by its type, in the app's locale: a protected method per type, which the app adds or overrides in a subclass */
export default class Formatter {
  /** App store, with the locale and the texts */
  protected oApp: Store;

  constructor(oApp: Store) {
    this.oApp = oApp;
  }

  /** The text of a value: the method named `type`, else the value as text; `-` without a value */
  public format(oValue: unknown, sType: string, oRow: NanoObject): string {
    // No value, its mark
    if ((oValue ?? '') === '') return EMPTY_TEXT;

    // The method of its type, or the value as text
    const oSelf: NanoObject = this;
    const fnFormat = sType !== 'format' && oSelf[sType];
    return typeof fnFormat === 'function' ? fnFormat.call(this, oValue, oRow) : String(oValue);
  }

  /** The tone of a value by its type, for its view to paint: `negative` for an amount under zero; none else */
  public tone(oValue: unknown, sType: string): string | undefined {
    return sType === 'money' && Number(oValue) < 0 ? 'negative' : undefined;
  }

  /** The current locale of the app (`es`) */
  protected get locale(): string {
    return locale(this.oApp);
  }

  /** A date as the locale writes it; a day without time (`2026-12-11`) as it is, in no zone */
  protected date(sValue: string): string {
    const isDay = DAY_PATTERN.test(sValue);
    const oOptions: Intl.DateTimeFormatOptions = {
      dateStyle: 'medium',
      ...(isDay && { timeZone: 'UTC' }),
    };
    return new Intl.DateTimeFormat(this.locale, oOptions).format(new Date(sValue));
  }

  /** A number with the locale's separators */
  protected number(iValue: number): string {
    return new Intl.NumberFormat(this.locale).format(iValue);
  }

  /** An amount in the currency of its row (`currency`), else in the app's; its cents only when it has some */
  protected money(iValue: number, oRow: NanoObject): string {
    const currency = oRow.currency ?? this.oApp.get('/currency');
    const oOptions = {
      style: 'currency',
      currency,
      trailingZeroDisplay: 'stripIfInteger',
    } as const;
    return new Intl.NumberFormat(this.locale, oOptions).format(iValue);
  }

  /** A boolean as its text, `nano.table.true` or `nano.table.false` */
  protected switch(isValue: boolean): string {
    return text(this.oApp, `nano.table.${isValue}`);
  }
}
