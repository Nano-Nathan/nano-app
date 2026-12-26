// First: Testing Library needs the DOM when it loads
import './dom';
import './env/formatter';
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, render, screen } from '@testing-library/react';
import Controller from '../src/controllers/Controller';
import Formatter from '../src/controllers/Formatter';
import createView from '../src/creators/createView';
import TestApp from './provider';
import type { NanoObject } from '@nano-app/core/types/objects';

/** Formatter of an app: a type of its own and a date of the framework's, wrapped */
class AppFormatter extends Formatter {
  /** An amount in the currency of its row */
  protected money(iValue: number, oRow: NanoObject): string {
    return `${oRow.currency} ${this.number(iValue)}`;
  }

  /** The framework's date, between brackets */
  protected date(sValue: string): string {
    return `[${super.date(sValue)}]`;
  }
}

/** Each value with its type, written by the formatter of its tree, apart by `|` */
const Values = createView(Controller, (oController, props) => (
  <output>
    {props.values
      .map(([oValue, sType]: [unknown, string]) =>
        oController.formatter.format(oValue, sType, { currency: 'ARS' }),
      )
      .join('|')}
  </output>
));

/** The text the formatter of a tree writes for each value */
function formatted(aValues: [unknown, string][], formatter?: typeof Formatter): string {
  render(
    <TestApp locale="es" formatter={formatter}>
      <Values values={aValues} />
    </TestApp>,
  );
  return screen.getByRole('status').textContent ?? '';
}

afterEach(cleanup);

describe('Formatter', () => {
  test('writes a day, a moment, a number and a boolean in the locale', () => {
    // A day keeps its date; a moment shows the day of the user's zone
    const sText = formatted([
      ['2026-12-11', 'date'],
      ['2026-12-11T02:00:00.000Z', 'date'],
      [1234567.5, 'number'],
      [true, 'switch'],
      [false, 'switch'],
    ]);
    assert.equal(sText, '11 dic 2026|10 dic 2026|1.234.567,5|Sí|No');
  });

  test('writes a value as text when its type has no method, and a dash without a value', () => {
    // A type without method, the format method itself, no value, an empty text
    const sText = formatted([
      ['Ana', 'text'],
      [42, 'format'],
      [null, 'number'],
      [undefined, 'date'],
      ['', 'text'],
    ]);
    assert.equal(sText, 'Ana|42|-|-|-');
  });

  test("writes an amount in the currency of its row, else in the app's, its cents only when it has some", () => {
    // Amounts of a row in dollars and of rows without currency, in an app in pesos
    const Amounts = createView(Controller, oController => (
      <output>
        {(
          [
            [1234.5, { currency: 'USD' }],
            [1234.5, {}],
            [1234, {}],
          ] satisfies [number, NanoObject][]
        )
          .map(([iValue, oRow]) => oController.formatter.format(iValue, 'money', oRow))
          .join('|')}
      </output>
    ));
    render(
      <TestApp locale="es-AR" currency="ARS">
        <Amounts />
      </TestApp>,
    );

    // The non-breaking space of the locale between the symbol and the amount
    assert.equal(
      screen.getByRole('status').textContent,
      'US$\u00a01.234,50|$\u00a01.234,50|$\u00a01.234',
    );
  });

  test("the app's subclass adds a type and overrides one, reaching the framework's with super", () => {
    // Its own money, its date over the framework's, the number of the framework
    const sText = formatted(
      [
        [1500, 'money'],
        ['2026-12-11', 'date'],
        [1500, 'number'],
      ],
      AppFormatter,
    );
    assert.equal(sText, 'ARS 1500|[11 dic 2026]|1500');
  });
  test('gives an amount under zero the tone negative, and no tone to the rest', () => {
    // A negative and a positive amount, zero, a negative number and no value
    const Tones = createView(Controller, oController => (
      <output>
        {(
          [
            [-50, 'money'],
            [50, 'money'],
            [0, 'money'],
            [-50, 'number'],
            [null, 'money'],
          ] satisfies [unknown, string][]
        )
          .map(([oValue, sType]) => oController.formatter.tone(oValue, sType) ?? 'none')
          .join('|')}
      </output>
    ));
    render(
      <TestApp locale="es">
        <Tones />
      </TestApp>,
    );

    // Only the amount under zero
    assert.equal(screen.getByRole('status').textContent, 'negative|none|none|none|none');
  });
});
