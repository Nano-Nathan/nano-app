import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { admin } from 'better-auth/plugins';
import { userPlugins } from '../../src/auth/users';
import { boot, findFreePort, request } from '../helpers';
import type { NanoObject } from '@nano-app/core';
import type { Booted, TestResponse } from '../helpers';

// Suite of the initial admin and the invitations, imported by database.test.ts

const CONFIG = {
  routesDir: 'tests/fixtures/auth/routes',
  authModule: resolve('tests/fixtures/auth/users.ts'),
};
const PASSWORD = 'a-password-of-its-own';
const OWNER = 'owner@nano-app.test';

describe('the options of the standard users', () => {
  test('fail at startup without what they need', async () => {
    // Each configuration that cannot work, and what it says
    const emailAndPassword = { enabled: true };
    const invitations = { login: 'https://app.test/login' };
    const oAdmin = admin();
    await assert.rejects(userPlugins({ emailAndPassword, invitations }), /admin plugin/);
    await assert.rejects(userPlugins({ invitations }, oAdmin), /emailAndPassword\.enabled/);
    const oNoLogin = { emailAndPassword, invitations: { login: '/login' } };
    await assert.rejects(userPlugins(oNoLogin, oAdmin), /invitations\.login/);
    const oNoMail = { emailAndPassword, invitations, admin: { email: OWNER } };
    await assert.rejects(userPlugins(oNoMail, oAdmin), /sendInvitation/);
  });

  test('add nothing when they are off', async () => {
    assert.deepEqual(await userPlugins({}), []);
  });
});

describe('standard users', { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' }, () => {
  // A database of its own: the initial admin needs one without users
  const sDatabase = `nano_users_${Date.now()}`;
  const oUrl = new URL(process.env.DATABASE_URL ?? 'postgres://localhost');
  oUrl.pathname = `/${sDatabase}`;
  const ENV: NodeJS.ProcessEnv = {
    // `bun test` sets `test`, where Better Auth skips the check of the origins
    NODE_ENV: 'development',
    BETTER_AUTH_SECRET: 'a-secret-only-for-the-tests-of-nano-app',
    DATABASE_URL: oUrl.href,
  };

  // Google's token endpoint: the code of a sign-in is the payload of its id token
  const oGoogle = createServer(async (oReq, oRes) => {
    let sBody = '';
    for await (const oChunk of oReq) sBody += oChunk;
    const id_token = `e30.${new URLSearchParams(sBody).get('code')}.sign`;
    oRes.writeHead(200, { 'content-type': 'application/json' });
    oRes.end(JSON.stringify({ access_token: 'access', token_type: 'Bearer', id_token }));
  });

  let oApp: Booted;
  let sOwner: string;

  /** Runs a statement in a database and gives its rows */
  async function query(sUrl: string, sStatement: string): Promise<NanoObject[]> {
    const { Client } = (await import('pg')).default;
    const oClient = new Client({ connectionString: sUrl });
    await oClient.connect();
    const { rows } = await oClient.query(sStatement);
    await oClient.end();
    return rows;
  }

  /** Sends a body to an endpoint of Better Auth, with a session cookie */
  function post(sPath: string, oBody: NanoObject, cookie = ''): Promise<TestResponse> {
    return request(oApp.url, `/auth${sPath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: oApp.url, cookie },
      body: JSON.stringify(oBody),
    });
  }

  /** The session cookie of an answer */
  function cookieOf({ headers }: TestResponse): string {
    return headers.getSetCookie()[0].split(';')[0];
  }

  /** The value a link brings in its query */
  function read(sUrl: string, sName: string): string {
    return new URL(sUrl).searchParams.get(sName) ?? '';
  }

  /** Boots the app again, with the email of the initial admin */
  async function restart(oEnv: NodeJS.ProcessEnv = {}): Promise<void> {
    oApp.child.kill('SIGKILL');
    oApp = await boot(CONFIG, { ...ENV, ADMIN_EMAIL: OWNER, ...oEnv });
    assert.match(oApp.output(), /READY/, oApp.output());
  }

  /** Waits for a text on the output and gives its match */
  async function until(oText: RegExp): Promise<RegExpMatchArray> {
    for (let i = 0; i < 100 && !oText.test(oApp.output()); i++) await delay(50);
    const aMatch = oApp.output().match(oText);
    assert.ok(aMatch, oApp.output());
    return aMatch;
  }

  /** The token of the first invitation mailed to an email with a role, once it is saved */
  async function mailed(sEmail: string, sRole: string): Promise<string> {
    const [, sUrl] = await until(new RegExp(`INVITE ${sEmail} ${sRole} (\\S+)`));
    const sToken = read(sUrl, 'invitation');

    // The one of the initial admin is saved after its mail: a restart in between sends another
    const sSaved = `SELECT 1 FROM nano_auth.verification WHERE value LIKE '%${sToken}%'`;
    let isSaved = false;
    for (let i = 0; i < 100 && !isSaved; i++) {
      isSaved = (await query(oUrl.href, sSaved)).length > 0;
      if (!isSaved) await delay(50);
    }
    assert.ok(isSaved, oApp.output());
    return sToken;
  }

  /** Takes every invitation to the past */
  async function expire(): Promise<void> {
    const sPast = `"expiresAt" = now() - interval '1 day'`;
    await query(oUrl.href, `UPDATE nano_auth.verification SET ${sPast}`);
  }

  /** Creates a user as the table does */
  async function create(email: string, role = 'student'): Promise<NanoObject> {
    const oCreated = await post('/users', { email, name: 'Created', role }, sOwner);
    assert.equal(oCreated.status, 200, JSON.stringify(oCreated.body));
    return oCreated.body.result;
  }

  /** The actions the list gives of a user */
  async function actionsOf(sId: string): Promise<string[]> {
    const { body } = await request(oApp.url, '/auth/users', { headers: { cookie: sOwner } });
    return body.result.values.find(({ id }: NanoObject) => id === sId).actions;
  }

  /** Invites a user as the owner and gives the token of the link */
  async function invite(id: string, sName = 'invite'): Promise<string> {
    const oInvited = await post(`/users/${sName}`, { id }, sOwner);
    assert.equal(oInvited.status, 200, JSON.stringify(oInvited.body));
    assert.ok(oInvited.body.result.url.startsWith('https://app.test/login?'));
    return read(oInvited.body.result.url, 'invitation');
  }

  /** Accepts an invitation with a password */
  function accept(
    email: string,
    invitation: string,
    oValues: NanoObject = {},
  ): Promise<TestResponse> {
    const oBody = { name: 'Guest', email, password: PASSWORD, invitation, ...oValues };
    return post('/accept-invitation', oBody);
  }

  /** Checks that an answer is a 403 of a code */
  function assertDenied({ status, body }: TestResponse, sCode: string): void {
    assert.equal(status, 403, JSON.stringify(body));
    assert.equal(body.message, `nano.auth.${sCode}`);
  }

  /** Signs in with a Google account, as the login does, and gives where it comes back */
  async function google(
    email: string,
    invitation?: string,
    verified = true,
  ): Promise<TestResponse> {
    // Asks the page of Google, with the invitation of the link
    const oAsked = await post('/sign-in/social', {
      provider: 'google',
      callbackURL: '/home',
      errorCallbackURL: '/login',
      additionalData: invitation && { invitation },
    });
    assert.equal(oAsked.status, 200, JSON.stringify(oAsked.body));

    // Google comes back with its code and the state
    const oClaims = { sub: email.toLowerCase(), name: 'Guest', email, email_verified: verified };
    const code = Buffer.from(JSON.stringify(oClaims)).toString('base64url');
    const state = read(oAsked.body.result.url, 'state');
    return request(oApp.url, `/auth/callback/google?${new URLSearchParams({ code, state })}`, {
      headers: { cookie: cookieOf(oAsked) },
      redirect: 'manual',
    });
  }

  /** The cookie of the session an answer opens */
  function sessionOf({ headers }: TestResponse): string {
    const sCookie = headers.getSetCookie().find(sValue => sValue.includes('session_token='));
    return sCookie?.split(';')[0] ?? '';
  }

  /** The user of the session an answer opens */
  async function userOf(oAnswer: TestResponse): Promise<NanoObject> {
    const oInit = { headers: { cookie: sessionOf(oAnswer) } };
    const { body } = await request(oApp.url, '/auth/get-session', oInit);
    return body.result.user;
  }

  /** Checks that Google came back home, or to the login with an error */
  function assertBack({ headers }: TestResponse, sError?: string): void {
    const oBack = new URL(headers.get('location') ?? '', oApp.url);
    assert.equal(oBack.searchParams.get('error'), sError ?? null, oApp.output());
    assert.equal(oBack.pathname, sError ? '/login' : '/home');
  }

  before(async () => {
    await query(process.env.DATABASE_URL!, `CREATE DATABASE ${sDatabase}`);
    const iPort = await findFreePort();
    await new Promise<void>(fnResolve => oGoogle.listen(iPort, fnResolve));
    ENV.GOOGLE_URL = `http://127.0.0.1:${iPort}`;
  });

  after(async () => {
    oApp?.child.kill('SIGKILL');
    oGoogle.close();
    await query(process.env.DATABASE_URL!, `DROP DATABASE ${sDatabase} WITH (FORCE)`);
  });

  test('without an email there is no initial admin', async () => {
    oApp = await boot(CONFIG, { ...ENV, ADMIN_EMAIL: '' });
    assert.match(oApp.output(), /READY/, oApp.output());
    assert.deepEqual(await query(oUrl.href, 'SELECT * FROM nano_auth."user"'), []);
  });

  test('the app starts when the mail of the initial admin fails, without its link on the output', async () => {
    await restart({ MAIL_FAILS: 'yes' });
    await until(/invitation of the initial admin was not sent/);
    assert.match(oApp.output(), /READY/);
    assert.match(oApp.output(), /invitation=\*\*\*/);
    assert.doesNotMatch(oApp.output(), /invitation=[0-9a-f]/);
  });

  test('a restart mails the initial admin only without an invitation in force', async () => {
    // The mail that failed goes out now
    await restart();
    const sFirst = await mailed(OWNER, 'trainer');

    // In force: nothing on the next startup
    await restart();
    await delay(500);
    assert.doesNotMatch(oApp.output(), /INVITE/);

    // Expired: another, and the first does not work
    await expire();
    await restart();
    const sSecond = await mailed(OWNER, 'trainer');
    assert.notEqual(sSecond, sFirst);
    assertDenied(await accept(OWNER, sFirst), 'INVITATION_REQUIRED');

    // It registers as any other user, with the first of the `adminRoles`
    const oOwner = await accept(OWNER, sSecond, { name: 'Owner' });
    assert.equal(oOwner.status, 200, JSON.stringify(oOwner.body));
    sOwner = sessionOf(oOwner);
    const { name, role } = await userOf(oOwner);
    assert.deepEqual({ name, role }, { name: 'Owner', role: 'trainer' });

    // Registered: nothing more
    await restart();
    await delay(500);
    assert.doesNotMatch(oApp.output(), /INVITE/);
    assert.equal((await query(oUrl.href, 'SELECT * FROM nano_auth."user"')).length, 1);
  });

  test('nobody signs up', async () => {
    for (const email of ['nobody@nano-app.test', OWNER]) {
      const oBody = { name: 'Nobody', email, password: PASSWORD };
      assertDenied(await post('/sign-up/email', oBody), 'INVITATION_REQUIRED');
    }
    assertBack(await google('nobody@nano-app.test'), 'INVITATION_REQUIRED');
  });

  test('an origin it does not trust answers an ApiResponse too', async () => {
    const { status, body } = await request(oApp.url, '/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.test', cookie: sOwner },
      body: JSON.stringify({ email: OWNER, password: PASSWORD }),
    });
    assert.deepEqual([status, body.type, body.message], [403, 'error', 'nano.auth.INVALID_ORIGIN']);
  });

  test('a user created is not invited, and does not get in on its own', async () => {
    const { email, id } = await create('created@nano-app.test');
    assert.deepEqual(await actionsOf(id), ['invite', 'ban']);
    assert.doesNotMatch(oApp.output(), new RegExp(`INVITE ${email}`));

    // Neither with Google nor with a reset, which answers as for an email without a user
    assertBack(await google(email), 'INVITATION_REQUIRED');
    const redirectTo = `${oApp.url}/login`;
    const oAsked = await post('/request-password-reset', { email, redirectTo });
    const oNobody = { email: 'nobody@nano-app.test', redirectTo };
    const oOther = await post('/request-password-reset', oNobody);
    assert.equal(oAsked.status, 200);
    assert.deepEqual({ ...oAsked.body, timestamp: 0 }, { ...oOther.body, timestamp: 0 });
    assert.doesNotMatch(oApp.output(), /RESET/);

    // Nor while it is invited, without the link
    await invite(id);
    assertBack(await google(email), 'INVITATION_REQUIRED');
    await post('/request-password-reset', { email, redirectTo });
    assert.doesNotMatch(oApp.output(), /RESET/);
  });

  test('an invitation is mailed, sent again and cancelled', async () => {
    // Its mail brings the link of the answer, which no list shows
    const { email, id } = await create('guest@nano-app.test');
    const sFirst = await invite(id);
    assert.equal(await mailed(email, 'student'), sFirst);
    const { body } = await request(oApp.url, '/auth/users', { headers: { cookie: sOwner } });
    assert.ok(!JSON.stringify(body).includes(sFirst));
    assert.deepEqual(await actionsOf(id), ['reinvite', 'uninvite', 'ban']);
    const oTwice = await post('/users/invite', { id }, sOwner);
    assert.equal(oTwice.body.message, 'nano.error.notApplicable');

    // Sent again: a new link, mailed too, in the place of the first
    const sSecond = await invite(id, 'reinvite');
    assert.notEqual(sSecond, sFirst);
    assert.match(oApp.output(), new RegExp(`INVITE ${email} student \\S+${sSecond}`));
    assertDenied(await accept(email, sFirst), 'INVITATION_REQUIRED');

    // Cancelled: the link does not work and the user stays, to invite again
    assert.equal((await post('/users/uninvite', { id }, sOwner)).status, 200);
    assertDenied(await accept(email, sSecond), 'INVITATION_REQUIRED');
    assertBack(await google(email, sSecond), 'INVITATION_REQUIRED');
    assert.deepEqual(await actionsOf(id), ['invite', 'ban']);
  });

  test('accepting registers the same user, once and only with its email', async () => {
    const { email, id } = await create('member@nano-app.test');
    const sToken = await invite(id);

    // Another email, no name or a short password do not use it up
    assertDenied(await accept('intruder@nano-app.test', sToken), 'INVITATION_EMAIL');
    assert.equal((await accept(email, sToken, { name: ' ' })).status, 400);
    const oShort = await accept(email, sToken, { password: 'short' });
    assert.equal(oShort.body.message, 'nano.auth.PASSWORD_TOO_SHORT');

    // Twice at once: one gets in, as the user that was created, who does not choose its role
    const aAnswers = await Promise.all([
      accept('Member@nano-app.test', sToken, { name: 'Mem Ber' }),
      accept('Member@nano-app.test', sToken, { name: 'Mem Ber' }),
    ]);
    assert.deepEqual(aAnswers.map(({ status }) => status).sort(), [200, 403]);
    const oUser = await userOf(aAnswers.find(({ status }) => status === 200)!);
    assert.equal(oUser.id, id);
    assert.equal(oUser.name, 'Mem Ber');
    assert.equal(oUser.role, 'student');

    // Registered: it signs in with its password, and has no invitation to give
    assertDenied(await accept(email, sToken), 'INVITATION_REQUIRED');
    assert.equal((await post('/sign-in/email', { email, password: PASSWORD })).status, 200);
    assert.deepEqual(await actionsOf(id), ['ban']);
    for (const sName of ['invite', 'reinvite', 'uninvite']) {
      const { status } = await post(`/users/${sName}`, { id }, sOwner);
      assert.equal(status, 400);
    }
  });

  test('a guest does not choose its role', async () => {
    const { email, id } = await create('climber@nano-app.test');
    const sToken = await invite(id);
    assert.equal((await accept(email, sToken, { role: 'trainer' })).status, 400);
    assert.equal((await userOf(await accept(email, sToken))).role, 'student');
  });

  test('a list without users answers its fields', async () => {
    const { status, body } = await request(oApp.url, '/auth/users', {
      method: 'QUERY',
      headers: { 'content-type': 'application/json', cookie: sOwner },
      body: JSON.stringify({ fields: true, where: { email: 'nobody@nano-app.test' } }),
    });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.result.values, []);
  });

  test('only the `adminRoles` invite, whatever else a role may do', async () => {
    const { id } = await create('target@nano-app.test');
    for (const sRole of ['student', 'manager']) {
      const oUser = await create(`${sRole}@nano-app.test`, sRole);
      const sCookie = sessionOf(await accept(oUser.email, await invite(oUser.id)));
      for (const sName of ['invite', 'reinvite', 'uninvite']) {
        const { status } = await post(`/users/${sName}`, { id }, sCookie);
        assert.equal(status, 403, `${sRole} ${sName}`);
      }
    }

    // Nor without a session; and an id that is not of a user
    assert.equal((await post('/users/invite', { id })).status, 401);
    assert.equal((await post('/users/invite', { id: 'other' }, sOwner)).status, 404);
  });

  test('an invitation expires, and is only for the email of its user', async () => {
    const { email, id } = await create('late@nano-app.test');
    const sToken = await invite(id);
    await expire();
    assertDenied(await accept(email, sToken), 'INVITATION_REQUIRED');
    assertBack(await google(email, sToken), 'INVITATION_REQUIRED');
    assert.deepEqual(await actionsOf(id), ['invite', 'ban']);

    // Its email changed: the link of the one before does not work
    const sOther = await invite(id);
    const oInit = {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: sOwner },
      body: JSON.stringify({ email: 'later@nano-app.test' }),
    };
    assert.equal((await request(oApp.url, `/auth/users/${id}`, oInit)).status, 200);
    assertDenied(await accept(email, sOther), 'INVITATION_REQUIRED');
    assert.deepEqual(await actionsOf(id), ['invite', 'ban']);
  });

  test('an invitation is accepted with Google, only with its email and once', async () => {
    // Another account of Google does not use it up
    const { email, id } = await create('google@nano-app.test');
    const sToken = await invite(id);
    assertBack(await google('intruder@nano-app.test', sToken), 'INVITATION_EMAIL');

    // Its own registers the same user, in any case
    const oGuest = await google('Google@nano-app.test', sToken);
    assertBack(oGuest);
    assert.equal((await userOf(oGuest)).id, id);
    assert.deepEqual(await actionsOf(id), ['ban']);
    assertBack(await google('intruder@nano-app.test', sToken), 'INVITATION_REQUIRED');

    // Registered, it signs in without the link
    assertBack(await google(email));
  });

  test('a user of Google adds a password with the reset, and signs in with both', async () => {
    // Without a password until the link of the mail sets it
    const oUser = { email: 'google@nano-app.test', password: PASSWORD };
    assert.equal((await post('/sign-in/email', oUser)).status, 401);
    const redirectTo = `${oApp.url}/login`;
    await post('/request-password-reset', { email: oUser.email, redirectTo });
    const [, sUrl] = await until(new RegExp(`RESET ${oUser.email} (\\S+)`));
    const oReset = { newPassword: PASSWORD, token: read(sUrl, 'token') };
    assert.equal((await post('/reset-password', oReset)).status, 200, oApp.output());

    // The same user, both ways
    const { id } = await userOf(await post('/sign-in/email', oUser));
    assert.ok(id);
    assert.equal((await userOf(await google(oUser.email))).id, id);
  });

  test('a user with a password signs in with the Google of its email, only when verified', async () => {
    // A user whose email was never verified
    const oUser = { email: 'climber@nano-app.test', password: PASSWORD };
    const { id, emailVerified } = await userOf(await post('/sign-in/email', oUser));
    assert.equal(emailVerified, false);
    assertBack(await google(oUser.email, undefined, false), 'account_not_linked');

    // Verified, it is the same user, who keeps the password
    const oBack = await google('Climber@nano-app.test');
    assertBack(oBack);
    assert.equal((await userOf(oBack)).id, id);
    assert.equal((await post('/sign-in/email', oUser)).status, 200);
  });
});
