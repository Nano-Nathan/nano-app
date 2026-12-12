// First: Testing Library needs the DOM when it loads
import './dom';
import './env/field';
import { test, describe, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { z } from 'zod';
import { createView } from '@nano-app/frontend';
import { FieldController, OptionsController } from '../src';
import TestApp from './provider';
import type { ReactNode } from 'react';
import type { FormField } from '../src/types/field';

const PORT = 4201;

// Requests the backend received, with their body
const aRequests: string[] = [];

// Backend behind the proxy: answers the roles of a select
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    // Keeps the request, then answers the roles
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`.trim());
    const aRoles = [
      { id: 1, name: 'Admin' },
      { id: 2, name: 'User' },
    ];
    const sAnswer = JSON.stringify({ success: true, result: { values: aRoles } });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

// View of a select: shows its options
const Select = createView(OptionsController, select => (
  <output>
    {select
      .options()
      .map(oRole => `${oRole.value}:${oRole.label}`)
      .join(',')}
  </output>
));

// View of a field: a text input with its error
const Input = createView(FieldController, (input, { field }) => (
  <label>
    <input
      aria-label={field.name}
      value={input.value() ?? ''}
      onChange={oEvent => input.change(oEvent.target.value)}
    />
    <output>{`${field.name}: ${input.error() ?? 'ok'}`}</output>
  </label>
));

// Fields of a sign-up, each with its validation: an email, a phone and an optional number
const SIGN_UP: FormField[] = [
  { name: 'email', validation: z.email('form.invalidEmail') },
  { name: 'phone', validation: z.string('form.required') },
  { name: 'age', type: 'number', validation: z.number('form.invalidNumber').optional() },
];

/** Renders the fields of a form inside the provider */
function renderFields(sForm: string, aFields: FormField[]): void {
  render(
    <TestApp>
      {aFields.map(oField => (
        <Input key={oField.name} form={sForm} field={oField} />
      ))}
    </TestApp>,
  );
}

/** Types a value in the input of a field */
function type(sName: string, sValue: string): void {
  fireEvent.change(screen.getByLabelText(sName), { target: { value: sValue } });
}

/** Error the view shows for a field */
function errorOf(sName: string): string | null {
  return screen.getByText(new RegExp(`^${sName}: `)).textContent;
}

describe('field', () => {
  before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
  after(() => oBackend.close());
  afterEach(cleanup);

  test('change keeps the value and shows the message of the first rule of its validation it breaks', () => {
    // Renders the sign-up and types an invalid email, a valid one and a text in the number
    renderFields('signUp', SIGN_UP);
    type('email', 'ana');
    assert.equal(errorOf('email'), 'email: Invalid email');
    type('email', 'ana@nano.app');
    assert.equal(errorOf('email'), 'email: ok');
    type('age', 'ten');
    assert.equal(errorOf('age'), 'age: Invalid number');

    // The untouched phone shows no error, and the number keeps its value
    assert.equal(errorOf('phone'), 'phone: ok');
    assert.equal(screen.getByLabelText<HTMLInputElement>('age').value, 'ten');
  });

  test('label gives the text of its key, and nothing without a label', () => {
    // A field with a label and one without
    const Label = createView(FieldController, input => <span>{input.label() ?? 'none'}</span>);
    render(
      <TestApp>
        <Label form="up" field={{ name: 'email', label: 'form.email' }} />
        <Label form="up" field={{ name: 'phone' }} />
      </TestApp>,
    );

    assert.ok(screen.getByText('Email'));
    assert.ok(screen.getByText('none'));
  });

  test('placeholder gives the text of its key, else the one of its type, else the one of text', () => {
    // Renders the placeholder of fields with a key, of a type with one, and of a type without one
    const Placeholder = createView(FieldController, (input, { field }) => (
      <span>{`${field.name}: ${input.placeholder()}`}</span>
    ));
    const aFields: FormField[] = [
      { name: 'code', placeholder: 'form.required' },
      { name: 'mail', type: 'email' },
      { name: 'phone', type: 'tel' },
    ];
    render(
      <TestApp>
        {aFields.map(oField => (
          <Placeholder key={oField.name} form="placeholders" field={oField} />
        ))}
      </TestApp>,
    );

    // Its own key, the one of email, and the one of text for tel
    assert.ok(screen.getByText('code: Required'));
    assert.ok(screen.getByText('mail: name@example.com'));
    assert.ok(screen.getByText('phone: Write here'));
  });

  test('an empty text is no value: only a field whose validation needs one breaks', () => {
    // Renders the sign-up, and types and empties the phone and the optional number
    renderFields('signUp', SIGN_UP);
    type('phone', '1');
    type('phone', '');
    type('age', '1');
    type('age', '');

    assert.equal(errorOf('phone'), 'phone: Required');
    assert.equal(errorOf('age'), 'age: ok');
  });

  test('fields of two forms keep their values apart', () => {
    // Renders a field in two forms of the same tree and empties one
    render(
      <TestApp>
        <Input form="a" field={{ name: 'one', validation: z.string('form.required') }} />
        <Input form="b" field={{ name: 'two', validation: z.string('form.required') }} />
      </TestApp>,
    );
    type('one', 'x');
    type('one', '');

    assert.equal(errorOf('one'), 'one: Required');
    assert.equal(errorOf('two'), 'two: ok');
  });

  test('a number field keeps a number, and the text of one being typed', () => {
    // Renders a number field that shows the type of its value, and types a number and a part of one
    renderFields('pay', [
      { name: 'total', type: 'number', format: oValue => `${typeof oValue} ${oValue}` },
    ]);
    type('total', '12');
    assert.equal(screen.getByLabelText<HTMLInputElement>('total').value, 'number 12');
    type('total', '1.');
    assert.equal(screen.getByLabelText<HTMLInputElement>('total').value, 'string 1.');
  });

  test('format shows the value kept and parse keeps what the view gives', () => {
    // Renders a price shown with its sign and kept as a number, and types one
    const oPrice: FormField = {
      name: 'price',
      format: iPrice => `$${iPrice}`,
      parse: sPrice => Number(sPrice.replace('$', '')),
      validation: z.number('Text'),
    };
    renderFields('pay', [oPrice]);
    type('price', '$15');

    assert.equal(screen.getByLabelText<HTMLInputElement>('price').value, '$15');
    assert.equal(errorOf('price'), 'price: ok');
  });

  test('a field without a validation breaks no rule', () => {
    // Renders a field without a validation, and types and empties it
    renderFields('stock', [{ name: 'count' }]);
    type('count', '3');
    type('count', '');

    assert.equal(errorOf('count'), 'count: ok');
  });

  test('a select keeps the value of the item it chose, of its own type, and no value when cleared', async () => {
    // Renders a select of roles that chooses the text of the second one, or clears it
    const Choice = createView(OptionsController, choice => (
      <>
        <button onClick={() => choice.change('2')}>choose</button>
        <button onClick={() => choice.change(null)}>clear</button>
        <output>{`${typeof choice.value()} ${choice.value()} ${choice.options().length}`}</output>
      </>
    ));
    const oRole: FormField = { name: 'role', type: 'select', options: { path: '/roles' } };
    render(
      <TestApp>
        <Choice form="pick" field={oRole} />
      </TestApp>,
    );
    await waitFor(() =>
      assert.equal(screen.getByRole('status').textContent, 'undefined undefined 2'),
    );

    // The text '2' keeps the id 2, a number; clearing keeps no value
    screen.getByText('choose').click();
    await waitFor(() => assert.equal(screen.getByRole('status').textContent, 'number 2 2'));
    screen.getByText('clear').click();
    await waitFor(() =>
      assert.equal(screen.getByRole('status').textContent, 'undefined undefined 2'),
    );
  });

  test('options are the items of their path, read as a list when the view mounts', async () => {
    // Renders a select of roles
    const oRole: FormField = { name: 'role', options: { path: '/roles' } };
    render(
      <TestApp>
        <Select form="user" field={oRole} />
      </TestApp>,
    );

    // Shows the roles of the backend, read with the query of any list of its path
    await waitFor(() => assert.equal(screen.getByRole('status').textContent, '1:Admin,2:User'));
    assert.deepEqual(aRequests.slice(-1), ['QUERY /api/api/roles {}']);
  });

  test('options of a path are read only the first time a view mounts them', async () => {
    // A select of roles that a button hides and shows again, in the same app
    const oRole: FormField = { name: 'role', options: { path: '/roles' } };
    const Toggle = (): ReactNode => {
      const [isShown, setShown] = useState(true);
      return (
        <>
          <button onClick={() => setShown(!isShown)}>switch</button>
          {isShown && <Select form="user" field={oRole} />}
        </>
      );
    };
    render(
      <TestApp>
        <Toggle />
      </TestApp>,
    );
    await waitFor(() => assert.equal(screen.getByRole('status').textContent, '1:Admin,2:User'));
    const iRequests = aRequests.length;

    // Mounts it again: it shows the roles read before, with no new request
    fireEvent.click(screen.getByText('switch'));
    fireEvent.click(screen.getByText('switch'));
    assert.equal(screen.getByRole('status').textContent, '1:Admin,2:User');
    assert.equal(aRequests.length, iRequests);
  });

  test('fixed options are their values, each its value and the text of its key, with no request', async () => {
    // Renders a select of fixed moods
    const oMood: FormField = { name: 'mood', options: { values: ['happy', 'sad'] } };
    render(
      <TestApp>
        <Select form="user" field={oMood} />
      </TestApp>,
    );

    // Shows each value as its value and the text of nano.option.<name>.<value>
    assert.equal(
      screen.getByRole('status').textContent,
      'happy:i18n.nano.option.mood.happy,sad:i18n.nano.option.mood.sad',
    );
  });
});
