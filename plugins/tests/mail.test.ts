import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRoute } from '@nano-app/backend';
import { startApp, request, findFreePort } from '../../backend/tests/helpers';
import mail, { sendMail } from '../mail';
import type { NanoObject } from '@nano-app/backend';

/** Default sender of the tests */
const FROM = 'app@nano-app.test';

/** A message of the tests */
const MESSAGE = { to: 'user@nano-app.test', subject: 'Hi', html: '<b>Hi</b>' };

/** The message a JSON transport built, as an object */
function built(oInfo: NanoObject): NanoObject {
  return JSON.parse(oInfo.message);
}

describe('mail', () => {
  // A route of the app that sends through sendMail
  const oSend = createRoute({ POST: async () => ({ result: built(await sendMail(MESSAGE)) }) });
  let oServer: Awaited<ReturnType<typeof startApp>>;
  after(() => oServer.close());

  test('sendMail before the plugin mounts rejects', async () => {
    // Nothing mounted yet in this process
    await assert.rejects(sendMail(MESSAGE), /Plugin mail is not mounted/);
  });

  test('sendMail sends with the default from, and a message may set its own', async () => {
    // An app with the plugin on a JSON transport
    oServer = await startApp([mail({ transport: { jsonTransport: true }, from: FROM })]);

    // The default sender, then the message's own
    const oDefault = built(await sendMail(MESSAGE));
    assert.deepEqual(
      [oDefault.from.address, oDefault.to[0].address, oDefault.subject, oDefault.html],
      [FROM, MESSAGE.to, MESSAGE.subject, MESSAGE.html],
    );
    const oOwn = built(await sendMail({ ...MESSAGE, from: 'other@nano-app.test' }));
    assert.equal(oOwn.from.address, 'other@nano-app.test');
  });

  test('a route of the app sends through sendMail', async () => {
    // The app's route beside the plugin
    await oServer.close();
    oServer = await startApp([
      mail({ transport: { jsonTransport: true }, from: FROM }),
      { routes: { '/send': oSend } },
    ]);

    // It answers the message it sent
    const { status, body } = await request(oServer.url, '/send', { method: 'POST' });
    assert.deepEqual([status, body.result.from.address], [200, FROM]);
  });

  test('a transport that fails makes sendMail reject', async () => {
    // An SMTP server that is not there
    await oServer.close();
    const iPort = await findFreePort();
    oServer = await startApp([mail({ transport: { host: '127.0.0.1', port: iPort }, from: FROM })]);

    // The transport's error
    await assert.rejects(sendMail(MESSAGE), { code: 'ESOCKET' });
  });
});
