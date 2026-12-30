// First: Testing Library needs the DOM when it loads
import './dom';
import './env/auth';
import { test, describe, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { NanoAppProvider, createView } from '@nano-app/frontend';
import { AuthController } from '../src';
import type { ReactNode } from 'react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

const PORT = 4201;

// Requests the backend received, and the urls the router or the browser went to
const aRequests: string[] = [];
const aVisited: string[] = [];

// Backend behind the proxy: keeps each request and answers it as done
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    // Keeps the request, with its store
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`);
    const isUsed = oReq.url?.endsWith('/check-reset-token') && sBody.includes('used');
    oRes.writeHead(isUsed ? 400 : 200, { 'content-type': 'application/json' });
    oRes.end(JSON.stringify({ success: !isUsed }));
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

// A sign-out loads the login again
mock.method(location, 'assign', (sHref: string) => aVisited.push(sHref));

/** Auth of the `api` store */
class ApiAuthController extends AuthController {
  protected api = this.stores.api;
}

/** View of an auth: its buttons */
function view(auth: AuthController): ReactNode {
  return (
    <div>
      <button onClick={() => auth.signIn({ email: 'ana@nano.app', password: 'secret' })}>
        sign in
      </button>
      <button onClick={() => auth.signUp({ email: 'ana@nano.app', password: 'secret' })}>
        sign up
      </button>
      <button onClick={auth.signOut}>sign out</button>
    </div>
  );
}

/** Renders a view inside the provider and the router of the app */
function renderApp(oNode: ReactNode): void {
  render(
    <AppRouterContext.Provider value={oRouter}>
      <NanoAppProvider>{oNode}</NanoAppProvider>
    </AppRouterContext.Provider>,
  );
}

describe('auth', () => {
  before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
  after(() => oBackend.close());
  afterEach(cleanup);
  beforeEach(() => {
    // Starts each test without requests nor visits
    aRequests.length = 0;
    aVisited.length = 0;
  });

  test('signIn sends the body to Better Auth with the kind of the subclass', async () => {
    // Renders an auth of the username method and signs in
    class UsernameController extends ApiAuthController {
      protected kind = 'username';
    }
    const Auth = createView(UsernameController, view);
    renderApp(<Auth />);
    fireEvent.click(screen.getByText('sign in'));

    await waitFor(() =>
      assert.deepEqual(aRequests, [
        'POST /api/api/auth/sign-in/username {"email":"ana@nano.app","password":"secret","callbackURL":"/","errorCallbackURL":"/"}',
      ]),
    );
  });

  test('signUp signs up with email by default, and signOut signs out', async () => {
    // Renders an auth, signs up and signs out
    const Auth = createView(ApiAuthController, view);
    renderApp(<Auth />);
    fireEvent.click(screen.getByText('sign up'));
    fireEvent.click(screen.getByText('sign out'));

    await waitFor(() => assert.equal(aRequests.length, 2));
    assert.ok(aRequests.some(sRequest => sRequest.startsWith('POST /api/api/auth/sign-up/email ')));
    assert.ok(aRequests.includes('POST /api/api/auth/sign-out {}'));
  });

  test('signOut goes to the prop login, /login by default', async () => {
    // Renders an auth with its default and one with a login of its own
    const Auth = createView(ApiAuthController, view);
    renderApp(<Auth />);
    fireEvent.click(screen.getByText('sign out'));
    await waitFor(() => assert.deepEqual(aVisited, ['/login']));
    cleanup();
    renderApp(<Auth login="/enter" />);
    fireEvent.click(screen.getByText('sign out'));

    await waitFor(() => assert.deepEqual(aVisited, ['/login', '/enter']));
  });

  test('the error a provider came back with goes to the messages, and the url drops it', async () => {
    // Comes back from a provider with an error, and renders an auth
    history.replaceState(null, '', '/login?error=signup_disabled');
    const Auth = createView(ApiAuthController, auth => (
      <output>{auth.stores.api.get('/message/list')?.[0]?.message}</output>
    ));
    renderApp(<Auth />);

    // The message is the key of the error, once, and the url drops it
    await waitFor(() =>
      assert.equal(screen.getByRole('status').textContent, 'nano.auth.signup_disabled'),
    );
    assert.equal(location.href, 'http://localhost:4201/login');
    history.replaceState(null, '', '/');
  });

  test('a reset link already used asks another one, a valid one its password', async () => {
    // Renders the mode of an auth with each token
    const Auth = createView(ApiAuthController, auth => <output>{auth.mode()}</output>);
    for (const [sToken, sMode] of [
      ['used', 'forgot'],
      ['good', 'reset'],
    ]) {
      history.replaceState(null, '', `/login?token=${sToken}`);
      renderApp(<Auth token={sToken} />);
      const sRequest = `POST /api/api/auth/check-reset-token {"token":"${sToken}"}`;
      await waitFor(() => assert.ok(aRequests.includes(sRequest)));
      await waitFor(() => assert.equal(screen.getByRole('status').textContent, sMode));
      cleanup();
    }
    history.replaceState(null, '', '/');
  });

  test('a subclass reads the api store it gives', async () => {
    // Renders an auth of the admin store and signs out
    class AdminController extends AuthController {
      protected api = this.stores.admin;
    }
    const Auth = createView(AdminController, view);
    renderApp(<Auth />);
    fireEvent.click(screen.getByText('sign out'));

    await waitFor(() => assert.deepEqual(aRequests, ['POST /api/admin/auth/sign-out {}']));
  });
});
