import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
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
const PASSWORD = 'the-first-password';
const OWN_PASSWORD = 'a-password-of-its-own';
const INITIAL = 'admin@nano-app.com';
const OWNER = 'owner@nano-app.test';

describe('the options of the standard users', () => {
  test('fail at startup without what they need', async () => {
    // Each configuration that cannot work, and what it says
    const emailAndPassword = { enabled: true };
    const oAdmin = admin();
    await assert.rejects(userPlugins({ emailAndPassword, invitations: {} }), /admin plugin/);
    await assert.rejects(userPlugins({ invitations: {} }, oAdmin), /emailAndPassword\.enabled/);
    const oClosed = { ...emailAndPassword, disableSignUp: true };
    await assert.rejects(
      userPlugins({ emailAndPassword: oClosed, invitations: {} }, oAdmin),
      /disableSignUp/,
    );
    const oNoMail: NanoObject = { emailAndPassword, admin: {} };
    await assert.rejects(userPlugins(oNoMail, oAdmin), /sendConfirmation/);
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

  /** Runs a statement in a database */
  async function query(sUrl: string, sStatement: string): Promise<void> {
    const { Client } = (await import('pg')).default;
    const oClient = new Client({ connectionString: sUrl });
    await oClient.connect();
    await oClient.query(sStatement);
    await oClient.end();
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

  /** Invites as the owner and gives the token of the link */
  async function invite(oBody: NanoObject): Promise<string> {
    const oInvited = await post('/invite', { redirectTo: `${oApp.url}/login`, ...oBody }, sOwner);
    assert.equal(oInvited.status, 200, JSON.stringify(oInvited.body));
    return read(oInvited.body.result.url, 'invitation');
  }

  /** Signs up with an invitation */
  function signUp(email: string, invitation?: string): Promise<TestResponse> {
    return post('/sign-up/email', { name: email, email, password: OWN_PASSWORD, invitation });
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

  /** The user of the session an answer opens */
  async function userOf(oAnswer: TestResponse): Promise<NanoObject> {
    const sCookie = oAnswer.headers
      .getSetCookie()
      .find(sValue => sValue.includes('session_token='));
    const oInit = { headers: { cookie: sCookie?.split(';')[0] ?? '' } };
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

  test('without a password there is no initial admin', async () => {
    // Boots over no users, without the password
    oApp = await boot(CONFIG, { ...ENV, INITIAL_PASSWORD: '' });
    assert.match(oApp.output(), /READY/, oApp.output());

    // Nobody signs in
    const { status } = await post('/sign-in/email', { email: INITIAL, password: PASSWORD });
    assert.equal(status, 401);
    oApp.child.kill('SIGKILL');
  });

  test('the initial admin reaches nothing before its setup', async () => {
    // Boots over no users, with the password, which is not on the output
    oApp = await boot(CONFIG, { ...ENV, INITIAL_PASSWORD: PASSWORD });
    assert.match(oApp.output(), /READY/, oApp.output());
    assert.ok(!oApp.output().includes(PASSWORD));

    // Signs in with the highest role, its setup pending and nothing granted
    const oSignIn = await post('/sign-in/email', { email: INITIAL, password: PASSWORD });
    assert.equal(oSignIn.status, 200, oApp.output());
    sOwner = cookieOf(oSignIn);
    const oInit = { headers: { cookie: sOwner } };
    const { body } = await request(oApp.url, '/auth/get-session', oInit);
    assert.equal(body.result.user.role, 'trainer');
    assert.equal(body.result.setup, true);
    assert.deepEqual(body.result.access, {});

    // The routes and the endpoints of Better Auth are closed
    const aDenied = [
      await request(oApp.url, '/auth/users', oInit),
      await request(oApp.url, '/auth/admin/list-users', oInit),
      await post('/change-password', { newPassword: 'x', currentPassword: PASSWORD }, sOwner),
      await post('/update-user', { name: 'Other' }, sOwner),
      await post('/invite', { role: 'student', redirectTo: oApp.url }, sOwner),
    ];
    for (const { status, body: oBody } of aDenied) {
      assert.equal(status, 403, JSON.stringify(oBody));
      assert.equal(oBody.message, 'nano.auth.SETUP_REQUIRED');
    }
  });

  test('the setup asks a new password, and a wrong email can be corrected', async () => {
    // Neither the same password nor a short one
    const oBody = { email: OWNER, redirectTo: `${oApp.url}/login` };
    const oSame = await post('/setup', { ...oBody, password: PASSWORD }, sOwner);
    assert.equal(oSame.body.message, 'nano.auth.SAME_PASSWORD');
    const oShort = await post('/setup', { ...oBody, password: 'short' }, sOwner);
    assert.equal(oShort.body.message, 'nano.auth.PASSWORD_TOO_SHORT');

    // An email written wrong: it signs in again with the initial one, still pending
    const oWrong = { ...oBody, email: 'onwer@nano-app.test', password: OWN_PASSWORD };
    assert.equal((await post('/setup', oWrong, sOwner)).status, 200, oApp.output());
    const oAgain = await post('/sign-in/email', { email: INITIAL, password: OWN_PASSWORD });
    assert.equal(oAgain.status, 200);
    sOwner = cookieOf(oAgain);

    // Sends the right one, whose link needs its session
    const oRight = await post('/setup', { ...oBody, password: OWN_PASSWORD }, sOwner);
    assert.equal(oRight.status, 200, JSON.stringify(oRight.body));
    const [, sUrl] = oApp.output().match(new RegExp(`CONFIRM ${OWNER} (\\S+)`))!;
    const token = read(sUrl, 'confirm');
    assert.equal((await post('/setup/confirm', { token })).status, 401);
    const oInvalid = await post('/setup/confirm', { token: 'other' }, sOwner);
    assert.equal(oInvalid.body.message, 'nano.auth.INVALID_TOKEN');
    const oConfirmed = await post('/setup/confirm', { token }, sOwner);
    assert.equal(oConfirmed.status, 200, JSON.stringify(oConfirmed.body));

    // Its old session is closed, and the new one reaches the users
    const oOld = await request(oApp.url, '/auth/users', { headers: { cookie: sOwner } });
    assert.equal(oOld.status, 401);
    sOwner = cookieOf(oConfirmed);
    const oUsers = await request(oApp.url, '/auth/users', { headers: { cookie: sOwner } });
    assert.equal(oUsers.status, 200, JSON.stringify(oUsers.body));
    assert.deepEqual(
      oUsers.body.result.values.map(({ email }: NanoObject) => email),
      [OWNER],
    );
  });

  test('a restart with users creates no other admin', async () => {
    // Boots again with the password
    oApp.child.kill('SIGKILL');
    oApp = await boot(CONFIG, { ...ENV, INITIAL_PASSWORD: PASSWORD });
    const { status } = await post('/sign-in/email', { email: INITIAL, password: PASSWORD });
    assert.equal(status, 401);
  });

  test('nobody signs up without an invitation', async () => {
    for (const sInvitation of [undefined, 'other']) {
      const { status, body } = await signUp('nobody@nano-app.test', sInvitation);
      assert.equal(status, 403);
      assert.equal(body.message, 'nano.auth.INVITATION_REQUIRED');
    }
  });

  test('an invitation gives its role, once', async () => {
    // Signs up with the email it is for, in any case
    const sToken = await invite({ role: 'student', email: 'Guest@nano-app.test' });
    const oGuest = await signUp('guest@nano-app.test', sToken);
    assert.equal(oGuest.status, 200, JSON.stringify(oGuest.body));
    const oInit = { headers: { cookie: cookieOf(oGuest) } };
    const { body } = await request(oApp.url, '/auth/get-session', oInit);
    assert.equal(body.result.user.role, 'student');
    assert.equal(body.result.setup, false);

    // The link is used, and a student does not invite
    assert.equal((await signUp('second@nano-app.test', sToken)).status, 403);
    const oBody = { role: 'student', email: 'third@nano-app.test', redirectTo: oApp.url };
    const oDenied = await post('/invite', oBody, cookieOf(oGuest));
    assert.equal(oDenied.status, 403);
    assert.equal(oDenied.body.message, 'nano.auth.FORBIDDEN');
  });

  test('an invitation is mailed, and only for its email', async () => {
    // The mail brings the link of the answer
    const sEmail = 'second-trainer@nano-app.test';
    const sToken = await invite({ role: 'trainer', email: sEmail });
    assert.match(oApp.output(), new RegExp(`INVITE ${sEmail} trainer \\S+${sToken}`));

    // Another email does not use it up
    const oOther = await signUp('intruder@nano-app.test', sToken);
    assert.equal(oOther.body.message, 'nano.auth.INVITATION_EMAIL');
    const oGuest = await signUp(sEmail, sToken);
    assert.equal(oGuest.status, 200, JSON.stringify(oGuest.body));
  });

  test('an invitation needs a role that exists, a new email and an origin of the app', async () => {
    const redirectTo = `${oApp.url}/login`;
    const email = 'new@nano-app.test';
    const oNoEmail = await post('/invite', { role: 'student', redirectTo }, sOwner);
    assert.equal(oNoEmail.status, 400);
    const oRole = await post('/invite', { role: 'owner', email, redirectTo }, sOwner);
    assert.equal(oRole.body.message, 'nano.auth.ROLE_NOT_FOUND');
    const oTaken = await post('/invite', { role: 'student', email: OWNER, redirectTo }, sOwner);
    assert.equal(oTaken.body.message, 'nano.auth.USER_ALREADY_EXISTS');
    const oOutside = { role: 'student', email, redirectTo: 'https://other.test/login' };
    assert.equal((await post('/invite', oOutside, sOwner)).status, 403);
  });

  test('an invitation expires', async () => {
    // Takes its time to the past
    const sToken = await invite({ role: 'student', email: 'late@nano-app.test' });
    await query(
      oUrl.href,
      `UPDATE nano_auth.verification SET "expiresAt" = now() - interval '1 day'`,
    );
    assert.equal((await signUp('late@nano-app.test', sToken)).status, 403);
    assertBack(await google('late@nano-app.test', sToken), 'INVITATION_REQUIRED');
  });

  test('an invitation signs up with Google, only for its email and once', async () => {
    // Another account of Google does not use it up
    const sEmail = 'google@nano-app.test';
    const sToken = await invite({ role: 'trainer', email: sEmail });
    assertBack(await google('intruder@nano-app.test', sToken), 'INVITATION_EMAIL');

    // Its own gives the role, in any case
    const oGuest = await google('Google@nano-app.test', sToken);
    assertBack(oGuest);
    const { email, role } = await userOf(oGuest);
    assert.deepEqual({ email, role }, { email: sEmail, role: 'trainer' });

    // It is used, and nobody signs up without one
    assertBack(await google('intruder@nano-app.test', sToken), 'INVITATION_REQUIRED');
    assertBack(await google('nobody@nano-app.test'), 'INVITATION_REQUIRED');
  });

  test('a user of Google adds a password with the reset, and signs in with both', async () => {
    // Without a password until the link of the mail sets it
    const oUser = { email: 'google@nano-app.test', password: OWN_PASSWORD };
    assert.equal((await post('/sign-in/email', oUser)).status, 401);
    const redirectTo = `${oApp.url}/login`;
    await post('/request-password-reset', { email: oUser.email, redirectTo });
    const [, sUrl] = oApp.output().match(new RegExp(`RESET ${oUser.email} (\\S+)`))!;
    const oReset = { newPassword: OWN_PASSWORD, token: read(sUrl, 'token') };
    assert.equal((await post('/reset-password', oReset)).status, 200, oApp.output());

    // The same user, both ways
    const { id } = await userOf(await post('/sign-in/email', oUser));
    assert.ok(id);
    assert.equal((await userOf(await google(oUser.email))).id, id);
  });

  test('a user with a password signs in with the Google of its email, only when verified', async () => {
    // A user whose email was never verified, as those before this
    const oUser = { email: 'guest@nano-app.test', password: OWN_PASSWORD };
    const { id, emailVerified } = await userOf(await post('/sign-in/email', oUser));
    assert.equal(emailVerified, false);
    assertBack(await google(oUser.email, undefined, false), 'account_not_linked');

    // Verified, it is the same user, who keeps the password
    const oBack = await google('Guest@nano-app.test');
    assertBack(oBack);
    assert.equal((await userOf(oBack)).id, id);
    assert.equal((await post('/sign-in/email', oUser)).status, 200);
  });

  test('the admin still creates users without an invitation', async () => {
    const oInit = {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: sOwner },
    };
    const oUser = { email: 'direct@nano-app.test', name: 'Direct', role: 'student' };
    const oCreated = await request(oApp.url, '/auth/users', {
      ...oInit,
      body: JSON.stringify(oUser),
    });
    assert.equal(oCreated.status, 200, JSON.stringify(oCreated.body));
  });
});
