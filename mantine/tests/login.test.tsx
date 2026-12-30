// First: Testing Library needs the DOM when it loads
import './dom';
import './env';
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InviteForm } from '../src';
import { LOGIN_FIELDS } from '../src/const';
import Login from '../src/pages/login/Login';
import TestApp, { aVisited } from './provider';
import type { ReactNode } from 'react';
import type { NanoObject } from '@nano-app/core/types/objects';

const PORT = 4202;

// Requests the backend received
const aRequests: string[] = [];

// Answers of the backend with a result: the link of an invitation and the roles
const RESULTS: NanoObject = {
  '/api/api/auth/invite': { url: 'http://localhost:4202/login?invitation=abc' },
  '/api/api/auth/roles': { values: [{ id: 'student', name: 'student' }] },
};

// Backend of the api store: keeps each request and answers it as done
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`);
    const sAnswer = JSON.stringify({ success: true, result: RESULTS[oReq.url ?? ''] });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

/** Login card of the api store that goes to /home, as createLoginPage renders it, with what it reads from a link and the session */
function LoginPage(oProps: NanoObject): ReactNode {
  return <Login home="/home" providers={['google']} signUp {...oProps} />;
}

before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
after(() => oBackend.close());

afterEach(() => {
  cleanup();
  aRequests.length = 0;
  aVisited.length = 0;
});

/** Renders the login page and types an email and a password */
function renderLogin(): void {
  render(
    <TestApp>
      <LoginPage />
    </TestApp>,
  );
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@nano.app' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
}

test('the login page shows its texts from the messages', () => {
  renderLogin();

  // The title and the buttons of the English messages
  assert.ok(screen.getByText('Welcome!'));
  assert.ok(screen.getByText('Sign in'));
  assert.ok(screen.getByText('Create account'));
});

test('the login page signs in at the store with the values and goes to home', async () => {
  renderLogin();

  // Submits the form
  fireEvent.submit(screen.getByText('Sign in'));

  // Better Auth's sign-in got the values, and the router went home
  await waitFor(() => assert.deepEqual(aVisited, ['/home']));
  assert.deepEqual(aRequests, [
    'POST /api/api/auth/sign-in/email {"email":"ana@nano.app","password":"secret","callbackURL":"/home","errorCallbackURL":"/"}',
  ]);
});

test('the login page signs up with the email as the name, in a form that starts empty, and goes to home', async () => {
  renderLogin();

  // Switches to sign-up, whose form starts empty, types the values again and submits
  fireEvent.click(screen.getByText('Create account'));
  assert.equal(screen.getByLabelText<HTMLInputElement>('Email').value, '');
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@nano.app' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Create account' }));

  // Better Auth's sign-up got the values with the name, and the router went home
  await waitFor(() => assert.deepEqual(aVisited, ['/home']));
  assert.deepEqual(aRequests, [
    'POST /api/api/auth/sign-up/email {"name":"ana@nano.app","email":"ana@nano.app","password":"secret","callbackURL":"/home","errorCallbackURL":"/"}',
  ]);
});

test('the login page asks Better Auth the page of Google, back to home', async () => {
  renderLogin();

  // Clicks the button of Google
  fireEvent.click(screen.getByText('Continue with Google'));

  // Better Auth's social sign-in got the provider and the home
  await waitFor(() =>
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/sign-in/social {"provider":"google","callbackURL":"/home","errorCallbackURL":"/"}',
    ]),
  );
});

test('the login page without sign-up offers no link to create an account', () => {
  // Renders a login only for users that exist
  const ClosedLogin = (): ReactNode => <Login home="/home" providers={[]} signUp={false} />;
  render(
    <TestApp>
      <ClosedLogin />
    </TestApp>,
  );

  // Signs in, and offers nothing to sign up
  assert.ok(screen.getByText('Sign in'));
  assert.equal(screen.queryByText('Create account'), null);
});

test('the sign-up shows its own fields', () => {
  // Renders a login that asks a phone to sign up
  const PhoneLogin = (): ReactNode => (
    <Login
      home="/home"
      providers={[]}
      signUp
      signUpFields={[...LOGIN_FIELDS, { name: 'phone', label: 'nano.login.email' }]}
    />
  );
  render(
    <TestApp>
      <PhoneLogin />
    </TestApp>,
  );

  // The sign-in has no phone; the sign-up has it
  assert.equal(screen.queryAllByRole('textbox').length, 1);
  fireEvent.click(screen.getByText('Create account'));
  assert.equal(screen.queryAllByRole('textbox').length, 2);
});

test('the forgot link asks a reset link for the email and goes back to sign in', async () => {
  // Opens the forgot mode, without providers nor password
  renderLogin();
  fireEvent.click(screen.getByText('Forgot your password?'));
  assert.equal(screen.queryByText('Continue with Google'), null);
  assert.equal(screen.queryByLabelText('Password'), null);

  // Sends the email
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@nano.app' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Send link' }));

  // Better Auth got it, and the card is the sign-in again
  await waitFor(() =>
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/request-password-reset {"email":"ana@nano.app","redirectTo":"http://localhost:4202/login"}',
    ]),
  );
  await waitFor(() => assert.ok(screen.getByLabelText('Password')));
});

test('a reset link opens the new password, with a link back to sign in', async () => {
  // Comes back from the link with its token: the new password from the first render
  history.replaceState(null, '', '/login?token=abc');
  render(
    <TestApp>
      <LoginPage token="abc" />
    </TestApp>,
  );

  // Sets the new password
  assert.ok(screen.getByLabelText('New password'));
  assert.ok(screen.getByText('Remembered it?'));
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'secret2' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Change password' }));

  // Better Auth got the token and the password
  await waitFor(() =>
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/reset-password {"newPassword":"secret2","token":"abc"}',
    ]),
  );
  history.replaceState(null, '', '/');
});

test('an invitation opens its sign-up with its email, even without an open one', async () => {
  // A login only for users that exist, with the link of an invitation
  render(
    <TestApp>
      <LoginPage signUp={false} invitation="abc" email="ana@nano.app" />
    </TestApp>,
  );
  assert.ok(screen.getByText('You were invited: create your account'));
  assert.ok(screen.getByText('Continue with Google'));

  // Its email is there: only the password is missing
  assert.equal(screen.getByLabelText<HTMLInputElement>('Email').value, 'ana@nano.app');
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Create account' }));
  await waitFor(() => assert.deepEqual(aVisited, ['/home']));
  assert.match(aRequests[0], /sign-up\/email .*"invitation":"abc"/);
});

test('the first sign-in asks a real email and a new password, with no way out', async () => {
  render(
    <TestApp>
      <LoginPage setup />
    </TestApp>,
  );
  assert.equal(screen.queryByText('Create account'), null);

  // Sends them, and says the link is on its way
  fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'ana@nano.app' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'secret2' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() =>
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/setup {"email":"ana@nano.app","password":"secret2","redirectTo":"http://localhost:4202/login"}',
    ]),
  );
});

test('the link of the email confirms it with a button', async () => {
  render(
    <TestApp>
      <LoginPage setup confirm="abc" />
    </TestApp>,
  );
  assert.ok(screen.getByText('Change it'));
  fireEvent.submit(screen.getByRole('button', { name: 'Confirm email' }));
  await waitFor(() => assert.deepEqual(aVisited, ['/home']));
});

test('the form of the invitations offers the roles and shows the link to copy', async () => {
  render(
    <TestApp>
      <InviteForm />
    </TestApp>,
  );

  // Chooses a role of the backend
  fireEvent.click(screen.getByLabelText('Role', { selector: 'input' }));
  fireEvent.click(await screen.findByText('student'));

  // Asks nothing without an email
  fireEvent.submit(screen.getByRole('button', { name: 'Invite' }));
  assert.ok(await screen.findByText('Invalid email'));
  assert.ok(!aRequests.some(sRequest => sRequest.includes('/invite')));
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@nano.app' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Invite' }));

  // The backend got it, and the link is there
  const oLink = await screen.findByLabelText<HTMLInputElement>('Invitation link');
  assert.equal(oLink.value, 'http://localhost:4202/login?invitation=abc');
  assert.ok(screen.getByRole('button', { name: 'Copy link' }));
  assert.ok(
    aRequests.includes(
      'POST /api/api/auth/invite {"role":"student","email":"ana@nano.app","redirectTo":"http://localhost:4202/login"}',
    ),
  );
});
