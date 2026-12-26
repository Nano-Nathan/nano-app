// First: the stores, before the frontend loads
import './env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { Controller, createView } from '@nano-app/frontend';
import ES from '@nano-app/core/i18n/es';
import Document from '../src/layout/components/Document';
import { oRouter, TestFormatter } from './provider';
import type { ReactNode } from 'react';

/** The html of a document inside the router of the app, like the root layout of Next */
function renderDocument(oDocument: ReactNode): string {
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={oRouter}>{oDocument}</AppRouterContext.Provider>,
  );
}

test('the document renders the html of its language, the color scheme script and the children', () => {
  // Document in Spanish, dark by default
  const sHtml = renderDocument(
    <Document options={{ lang: 'es', colorScheme: 'dark' }}>
      <p>child</p>
    </Document>,
  );

  // Its html, the script of its color scheme and the children inside the providers
  assert.match(sHtml, /^<html lang="es" data-mantine-color-scheme="light">/);
  assert.match(sHtml, /<head><script data-mantine-script="true">[^<]*: "dark";/);
  assert.match(sHtml, /<body style="[^"]*">.*<p>child<\/p><\/body>/s);
});

test('the document follows the color scheme of the system by default', () => {
  // Document without a color scheme
  const sHtml = renderDocument(
    <Document options={{ lang: 'es' }}>
      <p>child</p>
    </Document>,
  );

  // The script falls back to auto
  assert.match(sHtml, /<head><script data-mantine-script="true">[^<]*: "auto";/);
});

test('the locale the user chose is the language of the html', () => {
  // Document of an app in Spanish, with a user that chose English
  const sHtml = renderDocument(
    <Document options={{ lang: 'es' }} locale="en">
      <p>child</p>
    </Document>,
  );

  assert.match(sHtml, /^<html lang="en" /);
});

test("the app's formatter writes the values of the views", () => {
  // A view that writes an age with the formatter of its tree
  const Age = createView(Controller, oController => (
    <p>{oController.formatter.format(41, 'years', {})}</p>
  ));
  const sHtml = renderDocument(
    <Document options={{ lang: 'es', formatter: TestFormatter }}>
      <Age />
    </Document>,
  );

  assert.match(sHtml, /<p>41 years<\/p>/);
});

test("without the user's choice the layout's lang is the locale of the texts and the formatter", () => {
  // A view with a text and a number, in an app of the Spanish of Argentina
  const Values = createView(Controller, oController => (
    <p>{`${oController.text('nano.table.true')} ${oController.formatter.format(1234.5, 'number', {})}`}</p>
  ));
  const sHtml = renderDocument(
    <Document options={{ lang: 'es-AR' }}>
      <Values />
    </Document>,
  );

  // The text of Spanish and the number of Argentina
  assert.match(sHtml, /^<html lang="es-AR" /);
  assert.match(sHtml, new RegExp(`<p>${ES['nano.table.true']} 1\\.234,5</p>`));
});

test("the layout's currency is the one of an amount whose row has none", () => {
  // An amount without currency, in an app in pesos
  const Amount = createView(Controller, oController => (
    <p>{oController.formatter.format(1234.5, 'money', {})}</p>
  ));
  const sHtml = renderDocument(
    <Document options={{ lang: 'es-AR', currency: 'ARS' }}>
      <Amount />
    </Document>,
  );

  assert.match(sHtml, /<p>\$ 1\.234,50<\/p>/);
});
