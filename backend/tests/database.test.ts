import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { eq } from 'drizzle-orm';
import DatabaseManager from '../src/database/DatabaseManager';
import Drizzle from '../src/database/clients/Drizzle';
import { boot, push, request } from './helpers';
import * as schema from './fixtures/database/schema';
import { note } from './fixtures/database/push';
import { relations } from './fixtures/database/reserved';
import './database/better-auth';
import './database/users';
import type { Booted } from './helpers';

const FIXTURES = 'tests/fixtures/database';
const SCHEMA_MODULE = resolve(`${FIXTURES}/schema.ts`);

describe('database', () => {
  test('a nano_* schema is reserved for the plugin of its name', async () => {
    // The app, and a plugin of another name, with a table in nano_test
    for (const sName of ['app', 'other']) {
      await assert.rejects(
        DatabaseManager.mount(new Drizzle(sName, { relations: relations })),
        /"nano_test.items" breaks the rule, each nano_\* schema is reserved/,
      );
    }
  });

  test('a database without DATABASE_URL fails the startup', async () => {
    // Boots with a schema but no DATABASE_URL
    const oApp = await boot({ schemaModule: SCHEMA_MODULE }, { DATABASE_URL: '' });

    // Checks that it exits saying why
    assert.equal(await oApp.exited, 1);
    assert.match(oApp.output(), /DATABASE_URL environment variable is not defined/);
  });

  test('an app without a database mounts none and its handlers receive no client', async () => {
    // Boots without a schema nor DATABASE_URL
    const oApp = await boot({ routesDir: `${FIXTURES}/routes` }, { DATABASE_URL: '' });

    try {
      // Checks that the handler got no client and nothing was mounted
      const { body } = await request(oApp.url, '/has-db');
      assert.equal(body.result, false, oApp.output());
      assert.doesNotMatch(oApp.output(), /Database "app" mounted/);
    } finally {
      oApp.child.kill('SIGKILL');
    }
  });
});

describe('PostgreSQL', { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' }, () => {
  let oApp: Booted;

  before(async () => {
    // What the consumer does by hand: apply their schema
    await push(schema, ['app_data']);

    // Boots with the app's schema
    oApp = await boot({ routesDir: `${FIXTURES}/routes`, schemaModule: SCHEMA_MODULE });

    // Checks that it started with the client mounted
    assert.match(oApp.output(), /READY/, oApp.output());
    assert.match(oApp.output(), /Database "app" mounted/);
  });

  after(() => {
    oApp?.child.kill('SIGKILL');
  });

  test("the app's routes receive its client", async () => {
    // Checks that the route got the client
    const { body } = await request(oApp.url, '/has-db');
    assert.equal(body.result, true);
  });

  test("an app route reads and writes through the app's client and answers an ApiResponse", async () => {
    // Creates a note through the route
    const sTitle = `note-${Date.now()}`;
    const oCreated = await request(oApp.url, '/notes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: sTitle }),
    });
    assert.equal(oCreated.status, 200);
    assert.equal(oCreated.body.result.title, sTitle);

    // Checks that the list has it
    const oListed = await request(oApp.url, '/notes');
    assert.equal(oListed.status, 200);
    assert.ok(oListed.body.result.some((oNote: { title: string }) => oNote.title === sTitle));
  });
});

describe('migrations', { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' }, () => {
  test('the pending migrations of its folder are applied at startup', async () => {
    // Starts without the tables of the app nor Drizzle's record of its migrations
    await push({}, ['app_data', 'drizzle']);

    // Boots with the folder `drizzle-kit generate` wrote
    const oApp = await boot({
      routesDir: `${FIXTURES}/routes`,
      schemaModule: SCHEMA_MODULE,
      database: { migrate: `${FIXTURES}/migrations` },
    });

    try {
      // Checks that the table of the migration answers
      const { status, body } = await request(oApp.url, '/notes');
      assert.equal(status, 200, oApp.output());
      assert.deepEqual(body.result, []);
    } finally {
      oApp.child.kill('SIGKILL');
    }
  });
});

describe('push', { skip: !process.env.DATABASE_URL && 'DATABASE_URL is not set' }, () => {
  // A database of its own: a push owns the whole public schema
  const sName = `push_test_${Date.now()}`;
  let oAdmin: any;
  let oDb: any;

  /** Starts the app with Better Auth, which pushes the tables of a module, and stops it */
  async function start(sStartup: string, sModule = 'push'): Promise<void> {
    const oApp = await boot(
      {
        schemaModule: resolve(`${FIXTURES}/${sModule}.ts`),
        authModule: resolve('tests/fixtures/auth/options.ts'),
        database: { push: true },
      },
      {
        DATABASE_URL: oDb.$client.options.connectionString,
        BETTER_AUTH_SECRET: 'a-secret-only-for-the-tests-of-nano-app',
      },
    );
    oApp.child.kill('SIGKILL');
    assert.match(oApp.output(), /READY/, `${sStartup}: ${oApp.output()}`);
  }

  before(async () => {
    // Creates it and connects to it
    const { drizzle } = await import('drizzle-orm/node-postgres');
    oAdmin = drizzle(process.env.DATABASE_URL ?? '');
    await oAdmin.execute(`CREATE DATABASE "${sName}"`);
    const oUrl = new URL(process.env.DATABASE_URL ?? '');
    oUrl.pathname = sName;
    oDb = drizzle(oUrl.href);

    // The notes as a `pgTable` had them, with a row
    await oDb.execute('CREATE TABLE note (id serial PRIMARY KEY, title text NOT NULL)');
    await oDb.execute("INSERT INTO note (title) VALUES ('old')");
  });

  after(async () => {
    // Closes its connections and drops it
    await oDb.$client.end();
    await oAdmin.execute(`DROP DATABASE "${sName}" WITH (FORCE)`);
    await oAdmin.$client.end();
  });

  test('the enums and the schemas of its tables are created, and kept on the next startup', async () => {
    // The first startup creates them, the second finds them
    for (const sStartup of ['first', 'second']) await start(sStartup);
  });

  test('nanoTable dates the rows a table had, the new ones and each update', async () => {
    // The row from before the push, and a new one
    await start('dates');
    const [oOld] = await oDb.select().from(note);
    const [oNew] = await oDb.insert(note).values({ title: 'new' }).returning();
    assert.ok(oOld.createdAt instanceof Date && oOld.updatedAt instanceof Date);
    assert.deepEqual(oNew.updatedAt, oNew.createdAt);

    // An update moves only its last date
    const [oEdited] = await oDb
      .update(note)
      .set({ title: 'edited' })
      .where(eq(note.id, oNew.id))
      .returning();
    assert.deepEqual(oEdited.createdAt, oNew.createdAt);
    assert.ok(oEdited.updatedAt > oNew.updatedAt);
  });

  test('the tables of Better Auth and their rows stay, without tables of the app and with them', async () => {
    // A user, once its tables exist
    await start('tables');
    await oDb.execute(
      `INSERT INTO nano_auth."user" (id, name, email, "emailVerified") VALUES ('kept', 'Kept', 'kept@nano-app.test', true)`,
    );
    const sTables = `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'nano_auth' ORDER BY 1, 2`;
    const { rows: aBefore } = await oDb.execute(sTables);

    // Each app starts twice
    for (const sModule of ['empty', 'empty', 'push', 'push']) {
      await start(sModule, sModule);
      assert.deepEqual((await oDb.execute(sTables)).rows, aBefore, sModule);
      const { rows } = await oDb.execute('SELECT id FROM nano_auth."user"');
      assert.deepEqual(rows, [{ id: 'kept' }], sModule);
    }
  });
});
