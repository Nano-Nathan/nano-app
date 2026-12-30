// First: Testing Library needs the DOM when it loads
import './dom';
import './env/auth';
import { test, describe, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { NanoAppProvider, createView } from '@nano-app/frontend';
import { AuthController } from '../src';
import type { ReactNode } from 'react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { NanoObject } from '@nano-app/core/types/objects';

const PORT = 4201;

// Requests the backend received, and the urls the router went to
const aRequests: string[] = [];
const aVisited: string[] = [];

// Backend behind the proxy: keeps each request and answers it as done
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`);
    const sAnswer = JSON.stringify({ success: true });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

// Router of the app, keeping the urls it goes to
const oRouter: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: sHref => aVisited.push(sHref),
  replace: () => {},
  prefetch: () => {},
  bfcacheId: '',
};

/** Auth of the `api` store that goes to `/home` */
class HomeAuthController extends AuthController {
  protected home = '/home';
}

// View of the login: its mode, its messages and buttons
const Login = createView(HomeAuthController, login => (
  <div>
    <output>{login.mode()}</output>
    <p>{login.stores.api.get('/message/list')?.[0]?.message}</p>
    <button onClick={() => login.show('signUp')}>sign up</button>
    <button onClick={() => login.show('forgot')}>forgot</button>
    <button onClick={() => login.signInWith('google')}>google</button>
    <button onClick={() => login.send({ email: 'ana@nano.app', password: 'secret' })}>send</button>
  </div>
));

/** Renders a view inside the provider and the router of the app */
function renderApp(oView: ReactNode): void {
  render(
    <AppRouterContext.Provider value={oRouter}>
      <NanoAppProvider>{oView}</NanoAppProvider>
    </AppRouterContext.Provider>,
  );
}

/** Renders the login, with what the page reads from a link and the session */
function renderLogin(oProps: NanoObject = {}): void {
  renderApp(<Login {...oProps} />);
}

describe('auth login', () => {
  before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
  after(() => oBackend.close());
  afterEach(cleanup);
  beforeEach(() => {
    // Starts each test without requests nor visits
    aRequests.length = 0;
    aVisited.length = 0;
  });

  test('send signs in by default and goes home', async () => {
    renderLogin();
    fireEvent.click(screen.getByText('send'));

    // Better Auth's sign-in got the values, and the router went home
    await waitFor(() => assert.deepEqual(aVisited, ['/home']));
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/sign-in/email {"email":"ana@nano.app","password":"secret","callbackURL":"/home","errorCallbackURL":"/"}',
    ]);
  });

  test('the sign-up mode sends the email as the name', async () => {
    renderLogin();
    fireEvent.click(screen.getByText('sign up'));
    assert.equal(screen.getByRole('status').textContent, 'signUp');
    fireEvent.click(screen.getByText('send'));

    // Better Auth's sign-up got the values with the name, and the router went home
    await waitFor(() => assert.deepEqual(aVisited, ['/home']));
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/sign-up/email {"name":"ana@nano.app","email":"ana@nano.app","password":"secret","callbackURL":"/home","errorCallbackURL":"/"}',
    ]);
  });

  test('the forgot mode asks a reset link back to the login, then signs in with a message', async () => {
    renderLogin();
    fireEvent.click(screen.getByText('forgot'));
    fireEvent.click(screen.getByText('send'));

    // Better Auth got the email and the login, and the card went back to sign-in
    await waitFor(() => assert.equal(screen.getByRole('status').textContent, 'signIn'));
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/request-password-reset {"email":"ana@nano.app","redirectTo":"http://localhost:4201/login"}',
    ]);
    assert.ok(screen.getByText('nano.login.resetSent'));
  });

  test('the token of a reset link opens the reset, which sends it with the new password', async () => {
    // Comes back from the link with its token: reset from the first render
    history.replaceState(null, '', '/login?token=abc');
    renderLogin({ token: 'abc' });
    assert.equal(screen.getByRole('status').textContent, 'reset');
    assert.equal(location.search, '');
    fireEvent.click(screen.getByText('send'));

    // Better Auth got the token and the password, and the card went back to sign-in
    await waitFor(() => assert.equal(screen.getByRole('status').textContent, 'signIn'));
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/check-reset-token {"token":"abc"}',
      'POST /api/api/auth/reset-password {"newPassword":"secret","token":"abc"}',
    ]);
    assert.ok(screen.getByText('nano.login.passwordChanged'));
    history.replaceState(null, '', '/');
  });

  test('the token of an invitation opens it to accept, which sends it and goes home', async () => {
    // Comes from the link: its token leaves the url
    history.replaceState(null, '', '/login?invitation=abc');
    renderLogin({ invitation: 'abc' });
    assert.equal(screen.getByRole('status').textContent, 'accept');
    assert.equal(location.search, '');
    fireEvent.click(screen.getByText('send'));

    // The backend got the invitation with the values
    await waitFor(() => assert.deepEqual(aVisited, ['/home']));
    assert.deepEqual(aRequests, [
      'POST /api/api/auth/accept-invitation {"email":"ana@nano.app","password":"secret","invitation":"abc","callbackURL":"/home","errorCallbackURL":"/login"}',
    ]);
    history.replaceState(null, '', '/');
  });

  test('a provider gets the invitation of the link', async () => {
    renderLogin({ invitation: 'abc' });
    fireEvent.click(screen.getByText('google'));
    await waitFor(() =>
      assert.deepEqual(aRequests, [
        'POST /api/api/auth/sign-in/social {"provider":"google","additionalData":{"invitation":"abc"},"callbackURL":"/home","errorCallbackURL":"/"}',
      ]),
    );
  });
});
