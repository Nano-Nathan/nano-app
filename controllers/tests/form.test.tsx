// First: Testing Library needs the DOM when it loads
import './dom';
import './env/form';
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { z } from 'zod';
import { createView } from '@nano-app/frontend';
import { FieldController } from '../src';
import { FormController } from '../src';
import TestApp from './provider';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { FormField } from '../src/types/field';

// Views of the fields: a text and a checkbox, each with its form and name
const Input = createView(FieldController, (_oInput, props) => (
  <output>{`text ${props.form}.${props.field.name}`}</output>
));
const Checkbox = createView(FieldController, (_oCheckbox, props) => (
  <output>{`checkbox ${props.form}.${props.field.name}`}</output>
));

// Fields of a sign-up: a text, a checkbox and an email without a view
const SIGN_UP: FormField[] = [
  { name: 'name' },
  { name: 'terms', type: 'checkbox' },
  { name: 'email', type: 'email' },
];

// Fields of a login, each with its validation: an email and an optional number
const LOGIN: FormField[] = [
  { name: 'email', validation: z.email('form.required') },
  { name: 'age', type: 'number', validation: z.number().optional() },
];

// View of a field with an input and its error
const Field = createView(FieldController, (input, { field }) => (
  <label>
    <input
      aria-label={field.name}
      value={input.value() ?? ''}
      onChange={oEvent => input.change(oEvent.target.value)}
    />
    <output>{`${field.name}: ${input.error() ?? 'ok'}`}</output>
  </label>
));

// Values each submit sent, and what each submit returned
const aSent: NanoObject[] = [];
const aReturned: unknown[] = [];

/** Form whose fields are all texts */
class LoginController extends FormController {
  protected components = { text: Field };
}

// View of the login: its fields, a submit that keeps what it returns, and a reset
const Login = createView(LoginController, login => (
  <form onSubmit={oEvent => aReturned.push(login.submit(oEvent))}>
    {login.fields()}
    <button>send</button>
    <button type="button" onClick={login.reset}>
      reset
    </button>
  </form>
));

/** Renders the login, with the values it starts with, whose onSubmit keeps the values and answers `sent` */
function renderLogin(oValues?: NanoObject): void {
  render(
    <TestApp>
      <Login
        name="login"
        fields={LOGIN}
        values={oValues}
        onSubmit={(oValues: NanoObject) => {
          aSent.push(oValues);
          return 'sent';
        }}
      />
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

afterEach(() => {
  // Unmounts the views and forgets what the submits sent and returned
  cleanup();
  aSent.length = 0;
  aReturned.length = 0;
});

describe('form', () => {
  test('fields renders the view of each type in order, and the one of text without its own', () => {
    // Renders a form with views for text and checkbox
    class SignUpController extends FormController {
      protected components = { text: Input, checkbox: Checkbox };
    }
    const Form = createView(SignUpController, signUp => <form>{signUp.fields()}</form>);
    render(
      <TestApp>
        <Form name="signUp" fields={SIGN_UP} />
      </TestApp>,
    );

    // Each field shows its view, in the order of the config
    const aShown = screen.getAllByRole('status').map(oOutput => oOutput.textContent);
    assert.deepEqual(aShown, ['text signUp.name', 'checkbox signUp.terms', 'text signUp.email']);
  });

  test('fields fails with the fix when a field has no view nor text', () => {
    // Renders a form with only the checkbox view
    class CheckboxController extends FormController {
      protected components = { checkbox: Checkbox };
    }
    const Form = createView(CheckboxController, checks => <form>{checks.fields()}</form>);

    // The first field without a view stops the render
    assert.throws(
      () =>
        render(
          <TestApp>
            <Form name="signUp" fields={SIGN_UP} />
          </TestApp>,
        ),
      {
        message:
          'Form "signUp": the field "name" of type "text" has no view, and components has no "text" view to show it. Add one: components = { text: Input }.',
      },
    );
  });

  test('submit validates every field, also the untouched ones, and does not send', () => {
    // Types a valid age and submits without the email its validation needs
    renderLogin();
    type('age', '30');
    fireEvent.click(screen.getByText('send'));

    // The email shows its error and nothing is sent
    assert.equal(errorOf('email'), 'email: Required');
    assert.deepEqual(aSent, []);
    assert.deepEqual(aReturned, [undefined]);
  });

  test('submit sends the kept values and returns what onSubmit returns', () => {
    // Types both fields and submits
    renderLogin();
    type('email', 'ana@mail.com');
    type('age', '30');
    fireEvent.click(screen.getByText('send'));

    // Sends the email and the age as a number, and returns the answer of onSubmit
    assert.deepEqual(aSent, [{ email: 'ana@mail.com', age: 30 }]);
    assert.deepEqual(aReturned, ['sent']);
  });

  test('values are the ones it starts with, and submit sends them', async () => {
    // Renders the login with an email and submits it untouched
    renderLogin({ email: 'bea@mail.com' });
    await waitFor(() =>
      assert.equal(screen.getByLabelText<HTMLInputElement>('email').value, 'bea@mail.com'),
    );
    fireEvent.click(screen.getByText('send'));

    // Sends the values it started with
    assert.deepEqual(aSent, [{ email: 'bea@mail.com' }]);
  });

  test('reset empties the values and the errors', () => {
    // Types an age, submits to show the email's error, then resets
    renderLogin();
    type('age', '30');
    fireEvent.click(screen.getByText('send'));
    fireEvent.click(screen.getByText('reset'));

    // The inputs are empty and no field shows an error
    assert.equal(screen.getByLabelText<HTMLInputElement>('age').value, '');
    assert.equal(errorOf('email'), 'email: ok');
  });

  test('a form keeps its values when it leaves, and forgets them with clear', () => {
    // Types an email in a login, mounted again: once kept, once cleared
    const fnSubmit = (): string => 'sent';
    for (const [isClear, sValue] of [
      [false, 'ana@nano.app'],
      [true, ''],
    ] as const) {
      const { rerender } = render(
        <TestApp>
          <Login key="first" name="login" clear={isClear} fields={LOGIN} onSubmit={fnSubmit} />
        </TestApp>,
      );
      type('email', 'ana@nano.app');
      rerender(
        <TestApp>
          <Login key="again" name="login" clear={isClear} fields={LOGIN} onSubmit={fnSubmit} />
        </TestApp>,
      );

      // Its input as the option says
      assert.equal(screen.getByLabelText<HTMLInputElement>('email').value, sValue);
      cleanup();
    }
  });
});
