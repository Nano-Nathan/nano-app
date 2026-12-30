import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { boot, request } from '../helpers';
import type { NanoObject } from '@nano-app/core';
import type { Booted, TestResponse } from '../helpers';

// Better Auth suite, imported by database.test.ts

const FIXTURES = 'tests/fixtures/auth';
const PLUGIN_ROUTES = 'tests/fixtures/plugin-routes';

/** The plugins around the app: one with a plain route, one with routes with permissions */
const PLUGINS = {
  before: [{ name: 'before', basePath: '/before', routesDir: PLUGIN_ROUTES }],
  after: [
    { name: 'after', basePath: '/after', routesDir: PLUGIN_ROUTES },
    { name: 'permissions', basePath: '/permissions', routesDir: `${FIXTURES}/permission-routes` },
  ],
};

/** The app with Better Auth and its rate limit: its secret signs the cookies */
const CONFIG = {
  plugins: PLUGINS,
  routesDir: `${FIXTURES}/routes`,
  authModule: resolve(`${FIXTURES}/options.ts`),
};
const ENV = { BETTER_AUTH_SECRET: 'a-secret-only-for-the-tests-of-nano-app' };

describe('Better Auth without DATABASE_URL', () => {
  test('fails the startup', async () => {
    // Boots with Better Auth and no DATABASE_URL
    const oApp = await boot(CONFIG, { ...ENV, DATABASE_URL: '' });

    // Checks that it exits saying why
    assert.equal(await oApp.exited, 1);
    assert.match(oApp.output(), /DATABASE_URL environment variable is not defined/);
  });
});

describe('without Better Auth', () => {
  test('a route with permissions answers without checking them', async () => {
    // Boots the same plugins without Better Auth
    const oApp = await boot({ plugins: PLUGINS });

    try {
      // Checks that it answers anyway
      const { status } = await request(oApp.url, '/permissions/notes');
      assert.equal(status, 200, oApp.output());
    } finally {
      oApp.child.kill('SIGKILL');
    }
  });
});

describe(
  'without the admin plugin',
  { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' },
  () => {
    test('a route with permissions needs only a session, and the startup warns', async () => {
      // Boots the same plugins with Better Auth and no admin plugin
      const oApp = await boot({ ...CONFIG, authModule: resolve(`${FIXTURES}/no-admin.ts`) }, ENV);

      try {
        // Checks the warning, only for the routes that ask for permissions
        assert.match(oApp.output(), /Permissions of "\/permissions\/notes" are not checked/);
        assert.doesNotMatch(oApp.output(), /Permissions of "\/permissions\/open"/);

        // Without a session it answers 401
        const oDenied = await request(oApp.url, '/permissions/notes');
        assert.equal(oDenied.status, 401);

        // Signs up a user and keeps the session cookie
        const oSignUp = await request(oApp.url, '/auth/sign-up/email', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: oApp.url },
          body: JSON.stringify({
            name: 'User',
            email: `no-admin-${Date.now()}@nano-app.test`,
            password: 'a-long-password',
          }),
        });
        const oInit = { headers: { cookie: oSignUp.headers.get('set-cookie')!.split(';')[0] } };

        // With it the route answers, and the session has its access
        const oAllowed = await request(oApp.url, '/permissions/notes', oInit);
        assert.equal(oAllowed.status, 200, oApp.output());
        const { status, body } = await request(oApp.url, '/auth/get-session', oInit);
        assert.equal(status, 200, oApp.output());
        assert.equal(body.result.access['/permissions/notes'].read, true);
      } finally {
        oApp.child.kill('SIGKILL');
      }
    });
  },
);

describe(
  'the default order of the users',
  { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' },
  () => {
    test('sorts a list whose body brings no order', async () => {
      // Boots with the users by name
      const oApp = await boot({ ...CONFIG, authModule: resolve(`${FIXTURES}/order.ts`) }, ENV);
      assert.match(oApp.output(), /READY/, oApp.output());

      try {
        // Signs up two users with the tag of this run, the last by name first
        const sTag = `order${Date.now()}`;
        const oHeaders: NanoObject<string> = {
          'content-type': 'application/json',
          origin: oApp.url,
        };
        for (const sName of ['beta', 'alpha']) {
          const oSignUp = await request(oApp.url, '/auth/sign-up/email', {
            method: 'POST',
            headers: oHeaders,
            body: JSON.stringify({
              name: `${sName} ${sTag}`,
              email: `${sName}-${sTag}@nano-app.test`,
              password: 'a-long-password',
            }),
          });
          assert.equal(oSignUp.status, 200, JSON.stringify(oSignUp.body));
          oHeaders.cookie = oSignUp.headers.get('set-cookie')!.split(';')[0];
        }
        const fnNames = async (orderBy?: unknown) => {
          const { body } = await request(oApp.url, '/auth/users', {
            method: 'QUERY',
            headers: oHeaders,
            body: JSON.stringify({ where: { name: { ilike: `%${sTag}%` } }, orderBy }),
          });
          return body.result.values.map(({ name }: { name: string }) => name);
        };

        // By name without an order; the client's replaces it, an empty one too
        const aNames = [`alpha ${sTag}`, `beta ${sTag}`];
        assert.deepEqual(await fnNames(), aNames);
        assert.deepEqual(await fnNames({ name: 'desc' }), [...aNames].reverse());
        assert.equal((await fnNames({})).length, 2);
      } finally {
        oApp.child.kill('SIGKILL');
      }
    });

    test('fails the startup by a field the user lacks', async () => {
      // Boots with the users by an unknown field
      const sModule = resolve(`${FIXTURES}/order-invalid.ts`);
      const oApp = await boot({ ...CONFIG, authModule: sModule }, ENV);

      // Checks that it exits saying why
      assert.equal(await oApp.exited, 1);
      assert.match(oApp.output(), /`orderBy.users` takes one field of the user/);
    });
  },
);

describe('Better Auth', { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' }, () => {
  let oApp: Booted;
  let sCookie: string;

  before(async () => {
    // Boots with Better Auth: it creates its tables in nano_auth
    oApp = await boot(CONFIG, ENV);
    assert.match(oApp.output(), /READY/, oApp.output());
  });

  after(() => {
    oApp?.child.kill('SIGKILL');
  });

  test('its endpoints are public: signs up and signs in', async () => {
    // A browser sends its origin: Better Auth rejects a POST without it
    const oInit = {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: oApp.url },
    };
    const oCredentials = { email: `user-${Date.now()}@nano-app.test`, password: 'a-long-password' };

    // Signs up a user
    const oSignUp = await request(oApp.url, '/auth/sign-up/email', {
      ...oInit,
      body: JSON.stringify({ ...oCredentials, name: 'User' }),
    });
    assert.equal(oSignUp.status, 200, JSON.stringify(oSignUp.body));

    // Signs in and keeps the session cookie
    const oSignIn = await request(oApp.url, '/auth/sign-in/email', {
      ...oInit,
      body: JSON.stringify(oCredentials),
    });
    assert.equal(oSignIn.status, 200);
    sCookie = oSignIn.headers.get('set-cookie')!.split(';')[0];

    // Better Auth answers in the ApiResponse of the framework, a failure with its status
    assert.equal(oSignIn.body.success, true);
    assert.equal(oSignIn.body.result.user.email, oCredentials.email);
    const oWrong = await request(oApp.url, '/auth/sign-in/email', {
      ...oInit,
      body: JSON.stringify({ ...oCredentials, password: 'a-wrong-password' }),
    });
    assert.equal(oWrong.status, 401);
    assert.equal(oWrong.body.success, false);
    assert.equal(oWrong.body.type, 'error');
    assert.equal(oWrong.body.message, 'nano.auth.INVALID_EMAIL_OR_PASSWORD');

    // An error of its validation fails too, with its status
    const oInvalid = await request(oApp.url, '/auth/sign-up/email', {
      ...oInit,
      body: JSON.stringify(oCredentials),
    });
    assert.equal(oInvalid.status, 400);
    assert.equal(oInvalid.body.success, false);
  });

  test('the routes of the app need a session, and their handlers receive it', async () => {
    // Without a session
    const oDenied = await request(oApp.url, '/me');
    assert.equal(oDenied.status, 401);
    assert.equal(oDenied.body.message, 'nano.error.notAuthenticated');

    // With the session of the sign-in
    const oAllowed = await request(oApp.url, '/me', { headers: { cookie: sCookie } });
    assert.equal(oAllowed.status, 200);
    assert.match(oAllowed.body.result, /@nano-app\.test$/);
  });

  test('the plugins before and after the app need a session too', async () => {
    for (const sPath of ['/before/ping', '/after/ping']) {
      // Without a session
      const oDenied = await request(oApp.url, sPath);
      assert.equal(oDenied.status, 401);

      // With the session of the sign-in
      const oAllowed = await request(oApp.url, sPath, { headers: { cookie: sCookie } });
      assert.equal(oAllowed.status, 200);
    }
  });

  test('a public route answers without a session, and receives it when there is one', async () => {
    // Without a session
    const oAnonymous = await request(oApp.url, '/open');
    assert.equal(oAnonymous.status, 200);
    assert.equal(oAnonymous.body.result, null);

    // With the session of the sign-in
    const oSigned = await request(oApp.url, '/open', { headers: { cookie: sCookie } });
    assert.equal(oSigned.status, 200);
    assert.match(oSigned.body.result, /@nano-app\.test$/);
  });

  test('an unknown path answers 404 without a session', async () => {
    const { status } = await request(oApp.url, '/nowhere');
    assert.equal(status, 404);
  });

  test('a route with permissions needs them', async () => {
    // Without a session it still answers 401
    const oNoSession = await request(oApp.url, '/permissions/notes');
    assert.equal(oNoSession.status, 401);

    // The role of the user, admin, has no permission on notes
    const oDenied = await request(oApp.url, '/permissions/notes', { headers: { cookie: sCookie } });
    assert.equal(oDenied.status, 403);

    // It has the permission to list users
    const oGranted = await request(oApp.url, '/permissions/users', {
      headers: { cookie: sCookie },
    });
    assert.equal(oGranted.status, 200);

    // A public route answers without checking them
    const oPublic = await request(oApp.url, '/permissions/open');
    assert.equal(oPublic.status, 200);

    // Permissions of a method win over those of the route: it cannot read notes, but lists users
    const oListed = await request(oApp.url, '/permissions/methods', {
      headers: { cookie: sCookie },
    });
    const oCreated = await request(oApp.url, '/permissions/methods', {
      method: 'POST',
      headers: { cookie: sCookie },
    });
    assert.deepEqual([oListed.status, oCreated.status], [403, 200]);
  });

  test('the session says what its user may do, by path and action, only what it is granted', async () => {
    // The session of the admin
    const { body } = await request(oApp.url, '/auth/get-session', { headers: { cookie: sCookie } });
    const { access } = body.result;

    // The actions it is granted on each route, a public one too; none where it is denied
    assert.deepEqual(access['/permissions/methods'], { create: true });
    assert.deepEqual(access['/permissions/users'], { read: true });
    assert.deepEqual(access['/permissions/open'], { read: true });
    assert.equal(access['/permissions/notes'], undefined);
    assert.equal(access['/auth/users'].delete, true);
    assert.deepEqual(access['/auth/users/ban'], { create: true });
  });

  test('QUERY /auth/users filters and sorts them with the body of crud', async () => {
    // A tag of this run in their names, and a QUERY of the session
    const sTag = `tag${Date.now()}`;
    const fnSend = (sMethod: string, oBody: unknown) =>
      request(oApp.url, '/auth/users', {
        method: sMethod,
        headers: { 'content-type': 'application/json', origin: oApp.url, cookie: sCookie },
        body: JSON.stringify(oBody),
      });
    const fnNames = async (oWhere: unknown, oOrderBy?: unknown) => {
      const { body } = await fnSend('QUERY', { where: oWhere, orderBy: oOrderBy });
      return body.result.values.map(({ name }: { name: string }) => name);
    };

    // Creates two users with the tag, one of them a user and the other an admin
    for (const [sName, sRole] of [
      ['alpha', 'user'],
      ['beta', 'admin'],
    ]) {
      const oCreated = await fnSend('POST', {
        name: `${sName} ${sTag}`,
        email: `${sName}-${sTag}@nano-app.test`,
        role: sRole,
      });
      assert.equal(oCreated.status, 200, JSON.stringify(oCreated.body));
    }

    // ilike matches without case, sorted as orderBy says
    const oTag = { ilike: `%${sTag.toUpperCase()}%` };
    assert.deepEqual(await fnNames({ name: oTag }, { name: 'desc' }), [
      `beta ${sTag}`,
      `alpha ${sTag}`,
    ]);

    // Several filters at once, a plain value its equality
    assert.deepEqual(await fnNames({ name: oTag, role: 'user' }), [`alpha ${sTag}`]);

    // A range of dates in ISO
    const iNow = Date.now();
    const oToday = {
      gte: new Date(iNow - 60_000).toISOString(),
      lt: new Date(iNow + 60_000).toISOString(),
    };
    assert.equal((await fnNames({ name: oTag, createdAt: oToday })).length, 2);
    const oLater = { gte: new Date(iNow + 60_000).toISOString() };
    assert.deepEqual(await fnNames({ name: oTag, createdAt: oLater }), []);

    // Two sorts, a field it does not have or an operator Better Auth lacks answer 400
    for (const oBody of [
      { orderBy: { name: 'asc', email: 'asc' } },
      { where: { nowhere: 'x' } },
      { where: { OR: [{ name: 'x' }] } },
      { where: { name: { like: 'x%' } } },
      // Nor a value of another type than its field
      { where: { createdAt: 'yesterday' } },
      { where: { createdAt: { ilike: '%2026%' } } },
      { where: { emailVerified: 'yes' } },
      { where: { name: 1 } },
    ]) {
      const { status, body } = await fnSend('QUERY', oBody);
      assert.deepEqual([status, body.message], [400, 'nano.error.invalidBody']);
    }
  });

  test('the reset link goes straight to the page the frontend asked, and its token resets', async () => {
    // A user of its own
    const oInit = {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: oApp.url },
    };
    const sEmail = `reset-${Date.now()}@nano-app.test`;
    await request(oApp.url, '/auth/sign-up/email', {
      ...oInit,
      body: JSON.stringify({ email: sEmail, password: 'a-long-password', name: 'Reset' }),
    });

    // Asks the link back to the login of the frontend
    const sPage = `${oApp.url}/login`;
    const oAsk = await request(oApp.url, '/auth/request-password-reset', {
      ...oInit,
      body: JSON.stringify({ email: sEmail, redirectTo: sPage }),
    });
    assert.equal(oAsk.status, 200, JSON.stringify(oAsk.body));

    // The mail gets the page with the token, not the backend's url
    const aMatch = oApp.output().match(new RegExp(`RESET ${sPage}\\?token=(\\w+)`));
    assert.ok(aMatch, oApp.output());

    // Its link works until it is used
    const fnCheck = (token: string) =>
      request(oApp.url, '/auth/check-reset-token', { ...oInit, body: JSON.stringify({ token }) });
    assert.equal((await fnCheck(aMatch[1])).status, 200);

    // Its token sets the new password
    const oReset = await request(oApp.url, '/auth/reset-password', {
      ...oInit,
      body: JSON.stringify({ newPassword: 'another-long-password', token: aMatch[1] }),
    });
    assert.equal(oReset.status, 200, JSON.stringify(oReset.body));
    const oUsed = await fnCheck(aMatch[1]);
    assert.deepEqual([oUsed.status, oUsed.body.message], [400, 'nano.auth.INVALID_TOKEN']);
  });

  test('a user takes its email without a name, keeps its required fields and its own role', async () => {
    // A request of the session, and a user without a name
    const fnSend = (sPath: string, sMethod: string, oBody?: NanoObject) =>
      request(oApp.url, sPath, {
        method: sMethod,
        headers: { 'content-type': 'application/json', origin: oApp.url, cookie: sCookie },
        body: oBody && JSON.stringify(oBody),
      });
    const email = `nameless${Date.now()}@nano-app.test`;
    const { body: oCreated } = await fnSend('/auth/users', 'POST', { email, role: 'user' });
    assert.equal(oCreated.result.name, email);

    // A blank name or an empty required field answers 400
    const sPath = `/auth/users/${oCreated.result.id}`;
    for (const oBody of [{ name: '  ' }, { name: null }, { email: null }]) {
      const { status, body } = await fnSend(sPath, 'PUT', oBody);
      assert.deepEqual([status, body.message], [400, 'nano.error.invalidBody']);
    }

    // The role of another one changes; its own stays, though its form may send it as it is
    assert.equal((await fnSend(sPath, 'PUT', { role: 'admin' })).status, 200);
    const { body: oSession } = await fnSend('/auth/get-session', 'GET');
    const { id, role } = oSession.result.user;
    const oOwn = await fnSend(`/auth/users/${id}`, 'PUT', { role: 'user' });
    assert.deepEqual(
      [oOwn.status, oOwn.body.message],
      [400, 'nano.auth.YOU_CANNOT_CHANGE_YOUR_ROLE'],
    );
    assert.equal((await fnSend(`/auth/users/${id}`, 'PUT', { name: 'User', role })).status, 200);

    // Removes the user
    await fnSend(sPath, 'DELETE');
  });

  test('a path Better Auth does not have answers an ApiResponse too', async () => {
    const { status, body } = await request(oApp.url, '/auth/nowhere');
    assert.equal(status, 404);
    assert.deepEqual(body, { success: false, type: 'error', message: 'nano.error.notFound' });
  });

  test("/auth/users and /auth/roles answer the rest of crud's contract", async () => {
    // A request of the session
    const fnSend = (sPath: string, sMethod: string, oBody?: NanoObject) =>
      request(oApp.url, sPath, {
        method: sMethod,
        headers: { 'content-type': 'application/json', origin: oApp.url, cookie: sCookie },
        body: oBody && JSON.stringify(oBody),
      });

    // Its fields with their type, without users
    const { body: oFields } = await fnSend('/auth/users', 'QUERY', { fields: true, limit: 0 });
    assert.deepEqual(oFields.result.values, []);
    const aTypes = oFields.result.fields.map(({ name, type }: NanoObject) => `${name}:${type}`);
    assert.ok(aTypes.includes('id:string') && aTypes.includes('createdAt:date'));

    // A user by its id, then deleted: the answer is the user, and it is gone
    const sTag = `rest${Date.now()}`;
    const { body: oCreated } = await fnSend('/auth/users', 'POST', {
      name: sTag,
      email: `${sTag}@nano-app.test`,
    });
    const sPath = `/auth/users/${oCreated.result.id}`;
    const { body: oRead } = await fnSend(sPath, 'GET');
    assert.equal(oRead.result.name, sTag);
    const { body: oDeleted } = await fnSend(sPath, 'DELETE');
    assert.equal(oDeleted.result.name, sTag);
    assert.equal((await fnSend(sPath, 'GET')).status, 404);

    // The roles of the admin plugin, also with QUERY
    const { status, body: oRoles } = await fnSend('/auth/roles', 'QUERY', {});
    assert.equal(status, 200);
    assert.ok(oRoles.result.values.some(({ id }: NanoObject) => id === 'admin'));
  });

  test('a failure of Better Auth in a route of the users answers its status and its key', async () => {
    // A request of the session
    const fnSend = (sPath: string, sMethod: string, oBody?: NanoObject) =>
      request(oApp.url, sPath, {
        method: sMethod,
        headers: { 'content-type': 'application/json', origin: oApp.url, cookie: sCookie },
        body: oBody && JSON.stringify(oBody),
      });

    // Two users, and the one of the session
    const sTag = `repeated${Date.now()}`;
    const oUser = { name: sTag, email: `${sTag}@nano-app.test` };
    const { body: oFirst } = await fnSend('/auth/users', 'POST', oUser);
    const { body: oOther } = await fnSend('/auth/users', 'POST', {
      name: sTag,
      email: `other-${sTag}@nano-app.test`,
    });
    const { body: oSession } = await fnSend('/auth/get-session', 'GET');

    // A repeated email, created and updated, and removing oneself
    const sRepeated = 'nano.auth.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL';
    const sOther = `/auth/users/${oOther.result.id}`;
    const sSelf = `/auth/users/${oSession.result.user.id}`;
    const aFailures: [TestResponse, string][] = [
      [await fnSend('/auth/users', 'POST', oUser), sRepeated],
      [await fnSend(sOther, 'PUT', { email: oUser.email }), sRepeated],
      [await fnSend(sSelf, 'DELETE'), 'nano.auth.YOU_CANNOT_REMOVE_YOURSELF'],
    ];
    for (const [{ status, body }, message] of aFailures) {
      assert.equal(status, 400, JSON.stringify(body));
      assert.deepEqual(body, { success: false, type: 'error', message });
    }

    // Removes the users
    for (const { result } of [oFirst, oOther]) await fnSend(`/auth/users/${result.id}`, 'DELETE');
  });

  test('/auth/users/ban and /auth/users/unban run only when they apply', async () => {
    // A request of the session, and a user to ban
    const fnSend = (sPath: string, oBody: NanoObject) =>
      request(oApp.url, sPath, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: oApp.url, cookie: sCookie },
        body: JSON.stringify(oBody),
      });
    const sTag = `ban${Date.now()}`;
    const { body: oCreated } = await fnSend('/auth/users', {
      name: sTag,
      email: `${sTag}@nano-app.test`,
    });
    const { id } = oCreated.result;

    // Bans it once; again it does not apply
    const oBan = await fnSend('/auth/users/ban', { id });
    assert.equal(oBan.status, 200, JSON.stringify(oBan.body));
    assert.equal(oBan.body.result.banned, true);
    const oAgain = await fnSend('/auth/users/ban', { id });
    assert.deepEqual([oAgain.status, oAgain.body.message], [400, 'nano.error.notApplicable']);

    // Unbans it, and a body without an id is invalid
    const oUnban = await fnSend('/auth/users/unban', { id });
    assert.equal(oUnban.body.result.banned, false);
    assert.equal((await fnSend('/auth/users/ban', {})).status, 400);

    // Removes the user
    await request(oApp.url, `/auth/users/${id}`, {
      method: 'DELETE',
      headers: { origin: oApp.url, cookie: sCookie },
    });
  });

  test('sign-in is limited per client behind private proxies', async () => {
    // Signs in with a wrong password from a client: a forged IP, then the one its proxy appended
    const fnSignIn = (sForwardedFor: string) =>
      request(oApp.url, '/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: oApp.url,
          'x-forwarded-for': sForwardedFor,
        },
        body: JSON.stringify({ email: 'nobody@nano-app.test', password: 'a-wrong-password' }),
      });

    // Uses up the three attempts of one client: the fourth gets 429
    for (const _iTry of [1, 2, 3]) await fnSignIn('198.51.100.1, 203.0.113.1');
    const oLimited = await fnSignIn('198.51.100.1, 203.0.113.1');
    assert.equal(oLimited.status, 429);
    assert.equal(oLimited.body.type, 'error');
    assert.equal(oLimited.body.message, 'nano.error.tooManyRequests');

    // Another client with the same forged IP keeps its own count
    const oOther = await fnSignIn('198.51.100.1, 203.0.113.2');
    assert.notEqual(oOther.status, 429);
  });
});
