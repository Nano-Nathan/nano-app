import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Validator } from '@nano-app/core';
import Router from '../src/router/Router';
import { ROUTE } from '../src/router/validations';
import { startApp, request } from './helpers';
import { greet } from './fixtures/routes/shared.route';

describe('file path to express path', () => {
  // [routesDir, basePath, a path the route answers]
  const aCases: [string, string | undefined, string][] = [
    ['tests/fixtures/paths/index', undefined, '/'],
    ['tests/fixtures/paths/index-expression', undefined, '/users'],
    ['tests/fixtures/paths/plain', undefined, '/service/test/7'],
    ['tests/fixtures/paths/index', '/demo', '/demo'],
    ['tests/fixtures/paths/plain', '/demo', '/demo/service/test/7'],
    ['tests/fixtures/paths/index-expression', '/demo', '/demo/users'],
  ];

  // One test per case
  for (const [sRoutesDir, sBasePath, sPath] of aCases) {
    test(`${sRoutesDir.split('/').pop()} + base ${sBasePath ?? '-'} answers ${sPath}`, async () => {
      // Starts an app with the routes
      const oServer = await startApp([{ routesDir: sRoutesDir, basePath: sBasePath }]);

      // Checks that the route answers the path
      assert.equal((await request(oServer.url, sPath)).status, 200);

      // Stops the server
      await oServer.close();
    });
  }
});

describe('routes by file convention', () => {
  let oServer: Awaited<ReturnType<typeof startApp>>;

  before(async () => {
    oServer = await startApp();
  });
  after(async () => {
    await oServer.close();
  });

  test('index.route.ts is mounted on /', async () => {
    // Requests the root
    const { status, body } = await request(oServer.url, '/');

    // Checks that index.route.ts answered
    assert.equal(status, 200);
    assert.deepEqual(body, { success: true, message: 'root' });
  });

  test('health.route.ts is mounted on /health', async () => {
    // Requests /health
    const { status, body } = await request(oServer.url, '/health');

    // Checks that health.route.ts answered
    assert.equal(status, 200);
    assert.deepEqual(body.result, { status: 'ok' });
  });

  test('a nested route with an expression receives the params', async () => {
    // Requests the nested route with an id
    const { status, body } = await request(oServer.url, '/service/test/42');

    // Checks that the handler read the param
    assert.equal(status, 200);
    assert.deepEqual(body.result, { id: '42' });
  });

  test('the status of a handler is the HTTP status, and an error status sets success false', async () => {
    // Calls the handler that returns status 409
    const { status, body } = await request(oServer.url, '/service/test/42', { method: 'DELETE' });

    // Checks the 409
    assert.equal(status, 409);
    assert.deepEqual(body, { success: false, message: 'Cannot be deleted' });
  });

  test('QUERY reaches the handler with its body', async () => {
    // Sends a QUERY with a JSON body
    const { status, body } = await request(oServer.url, '/service/test/42', {
      method: 'QUERY',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'nano' }),
    });

    // Checks that the handler read the param and the body
    assert.equal(status, 200);
    assert.deepEqual(body.result, { id: '42', query: { name: 'nano' } });
  });

  test('an undeclared method answers 405', async () => {
    // Calls a method the route does not define
    const { status, body } = await request(oServer.url, '/health', { method: 'PUT' });

    // Checks the 405
    assert.equal(status, 405);
    assert.equal(body.message, 'nano.error.methodNotAllowed');
  });

  test('the JSON body reaches the handlers parsed', async () => {
    // Posts a JSON body
    const { status, body } = await request(oServer.url, '/health', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bruno' }),
    });

    // Checks that the handler got it parsed, with its status 201
    assert.equal(status, 201);
    assert.deepEqual(body.result, { name: 'Bruno' });
  });

  test('a route file exports functions beside its route, for code outside it', async () => {
    // Requests the route that uses its own export
    const { status, body } = await request(oServer.url, '/shared');

    // Checks that the route mounted and the export works from outside
    assert.equal(status, 200);
    assert.equal(body.result, 'hello route');
    assert.equal(greet('job'), 'hello job');
  });

  test('an invalid route file fails its mount, naming the file', async () => {
    // Mounts a folder with a route that does not export handlers
    const oRouter = new Router('tests/fixtures/broken-routes');

    // Checks that it throws with the file and what is wrong
    await assert.rejects(oRouter.load(), /\/broken:\n.*expected object, received string/);
  });

  test('a route whose public is not a boolean fails, naming the file', () => {
    // Checks the route of a file with a public that is not a boolean
    const oRoute = { public: 'yes', GET: () => ({}) };
    assert.throws(
      () => Validator.validate(ROUTE, oRoute, '/bad'),
      /\/bad:\n.*expected boolean, received string\n.*public/,
    );
  });

  test('a route with a key that is not an option nor an HTTP method fails, naming the key', () => {
    // Checks the route of a file with a method nano-app does not handle
    const oRoute = { GET: () => ({}), PATCH: () => ({}) };
    assert.throws(() => Validator.validate(ROUTE, oRoute, '/bad'), /\/bad:\n.*"PATCH"/);
  });
});
