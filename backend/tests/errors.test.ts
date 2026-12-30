import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, request } from './helpers';

describe('error handling', () => {
  let oServer: Awaited<ReturnType<typeof startApp>>;

  before(async () => {
    oServer = await startApp();
  });

  after(async () => {
    await oServer.close();
  });

  test('a throw with status and message becomes an ApiResponse', async () => {
    // Requests the route that throws { status, message }
    const { status, body } = await request(oServer.url, '/throw/object');

    // Checks the status and the ApiResponse
    assert.equal(status, 409);
    assert.deepEqual(body, { success: false, type: 'error', message: 'Already exists' });
  });

  test('a thrown string answers 400 with the text as message', async () => {
    // Requests the route that throws a string
    const { status, body } = await request(oServer.url, '/throw/string');

    // Checks that the string is the message of a 400
    assert.equal(status, 400);
    assert.deepEqual(body, { success: false, type: 'error', message: 'Field name is required' });
  });

  test('an Error without status answers 500 without its message', async () => {
    // Requests the route that throws an Error
    const { status, body } = await request(oServer.url, '/throw/error');

    // Checks that it is a 500 that hides the Error's message
    assert.equal(status, 500);
    assert.equal(body.success, false);
    assert.equal(body.message, 'nano.error.internal');
  });

  test('a status that is not of an error answers 500, and one without a message says it failed', async () => {
    // Requests the route that throws each
    const oStatus = await request(oServer.url, '/throw/status');
    const oMessage = await request(oServer.url, '/throw/status', { method: 'POST' });

    // Checks the status and the key of each
    assert.deepEqual([oStatus.status, oStatus.body.message], [500, 'nano.error.internal']);
    assert.deepEqual([oMessage.status, oMessage.body.message], [409, 'nano.error.requestFailed']);
  });

  test('a body its parser rejects and a url badly encoded answer a key, not their message', async () => {
    // Sends a broken JSON, one over the limit and a broken url
    const fnSend = (body: string) =>
      request(oServer.url, '/health', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
    const oBroken = await fnSend('{"name":');
    const oLarge = await fnSend(JSON.stringify({ name: 'x'.repeat(20_000_000) }));
    const oUrl = await request(oServer.url, '/service/test/%E0%A4%A');

    // Checks the status and the key of each
    assert.deepEqual([oBroken.status, oBroken.body.message], [400, 'nano.error.invalidBody']);
    assert.deepEqual([oLarge.status, oLarge.body.message], [413, 'nano.error.tooLarge']);
    assert.deepEqual([oUrl.status, oUrl.body.message], [400, 'nano.error.invalidBody']);
  });

  test('the type of what was thrown goes in the response', async () => {
    // Requests the route that throws a warning
    const { status, body } = await request(oServer.url, '/throw/warning');

    // Checks the status and the flag
    assert.equal(status, 422);
    assert.equal(body.type, 'warning');
  });

  test('a path without a route becomes a 404', async () => {
    // Requests a path with no route
    const { status, body } = await request(oServer.url, '/missing');

    // Checks the 404 ApiResponse
    assert.equal(status, 404);
    assert.deepEqual(body, { success: false, type: 'error', message: 'nano.error.notFound' });
  });
});
