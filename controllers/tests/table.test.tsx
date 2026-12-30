// First: Testing Library needs the DOM when it loads
import './dom';
import './env/table';
import { test, describe, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { AccessProvider, createView } from '@nano-app/frontend';
import { TableController } from '../src';
import TestApp from './provider';
import type { ReactNode } from 'react';
import type { ApiResponse } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';

const PORT = 4201;

// Users of the backend, and the requests it received
const USERS = ['Ana', 'Beto', 'Ciro'].map((sName, iId) => ({ id: iId, name: sName }));
const aRequests: string[] = [];
// Status of the next answer when it fails, once
let iFailed = 0;

// Link the backend gives to an invitation
const LINK = 'https://nano.app/login?invitation=abc';

// Backend behind the proxy: answers the users as crud does, or their columns when asked
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    // Keeps the request, with its store and its body
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`.trim());

    // The failure asked, once
    if (iFailed) {
      oRes.writeHead(iFailed, { 'content-type': 'application/json' }).end('{"success":false}');
      iFailed = 0;
      return;
    }

    // The columns without rows when asked, or the users of the page
    const { fields, limit, offset = 0 } = JSON.parse(sBody || '{}');
    const oResult = fields
      ? {
          values: [],
          fields: [
            { name: 'id', type: 'number' },
            { name: 'name', type: 'string' },
            { name: 'banned', type: 'boolean' },
            { name: 'role', type: 'string', options: ['admin', 'user'] },
            // Only the events have a day, and only the notes the dates of the backend
            ...(oReq.url?.endsWith('/events')
              ? [
                  { name: 'day', type: 'date', day: true },
                  { name: 'startsAt', type: 'date' },
                ]
              : []),
            ...(oReq.url?.endsWith('/notes')
              ? ['createdAt', 'updatedAt'].map(name => ({ name, type: 'date' }))
              : []),
          ],
        }
      : { values: USERS.slice(offset, limit && offset + limit) };
    const isInvite = oReq.url?.endsWith('/users/invite');
    const sAnswer = JSON.stringify({ success: true, result: isInvite ? { url: LINK } : oResult });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

// Columns a view gives: the name only
const COLUMNS = [{ name: 'name' }];

/** View of a table: the names of its rows, the name of a field shown by `cell` */
function view(users: TableController): ReactNode {
  const oField = { name: 'name', display: 'at' };
  return (
    <output>
      {users
        .rows()
        .map((oRow: NanoObject) => users.cell(oRow, oField))
        .join(',')}
    </output>
  );
}

/** Renders a view inside the provider */
function renderApp(oNode: ReactNode): void {
  render(<TestApp>{oNode}</TestApp>);
}

/** Waits until the table shows these names */
async function expectNames(sNames: string): Promise<void> {
  await waitFor(() => assert.equal(screen.getByRole('status').textContent, sNames));
}

describe('table', () => {
  before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
  after(() => oBackend.close());
  afterEach(cleanup);
  beforeEach(() => {
    // Starts each test without requests
    aRequests.length = 0;
  });

  test('reads the rows of its path when the view mounts, each cell as its display writes it', async () => {
    // Renders the users with the columns of the view
    const Users = createView(TableController, view);
    renderApp(<Users path="/users" columns={COLUMNS} />);

    // Reads the rows and the fields its columns go over
    await expectNames('@Ana,@Beto,@Ciro');
    assert.deepEqual([...aRequests].sort(), [
      'QUERY /api/api/users {"fields":true,"limit":0}',
      'QUERY /api/api/users {"limit":50,"offset":0}',
    ]);
  });

  test('a boolean cell says its text, as its filter does', async () => {
    // Renders the cells of banned of two rows, once its rows came
    const aRows = [{ banned: true }, { banned: false }];
    const Banned = createView(TableController, users => (
      <output>
        {!users.isLoading() &&
          aRows.map(oRow => users.cell(oRow, { name: 'banned', type: 'switch' })).join(',')}
      </output>
    ));
    renderApp(<Banned path="/users" columns={COLUMNS} />);

    // Each says the text of its value, once its rows came
    await expectNames('i18n.nano.table.true,i18n.nano.table.false');
  });

  test('a cell of an amount under zero has the tone negative, by its display', async () => {
    // Renders the tone of the balance of three rows, an amount by its display
    const oField = { name: 'balance', display: 'money' };
    const aRows = [{ balance: -10 }, { balance: 10 }, { balance: null }];
    const Balances = createView(TableController, users => (
      <output>
        {!users.isLoading() && aRows.map(oRow => users.tone(oRow, oField) ?? 'none').join(',')}
      </output>
    ));
    renderApp(<Balances path="/users" columns={[oField]} />);

    // Only the one under zero
    await expectNames('negative,none,none');
  });

  test('a cell of a field with options says the label of the item its id points to', async () => {
    // Renders the owner of three rows by the users of a path, once its options came
    const oField = { name: 'ownerId', type: 'select', options: { path: '/people' } };
    const aRows = [{ ownerId: 1 }, { ownerId: 9 }, { ownerId: null }];
    const Owners = createView(TableController, users => (
      <output>{!users.isLoading() && aRows.map(oRow => users.cell(oRow, oField)).join(',')}</output>
    ));
    renderApp(<Owners path="/users" columns={[oField]} />);

    // The name of its item, the id without one, and the mark of no value
    await expectNames('Beto,9,-');
  });

  test('a column with a relation reads its item with each row and says its label', async () => {
    // Renders the owner of a row that brings it, and of one without it
    const oField = { name: 'ownerId', relation: 'owner', options: { path: '/people' } };
    const aRows = [
      { ownerId: 1, owner: { name: 'Beto' } },
      { ownerId: 2, owner: null },
    ];
    const Owners = createView(TableController, users => (
      <output>{!users.isLoading() && aRows.map(oRow => users.cell(oRow, oField)).join(',')}</output>
    ));
    renderApp(<Owners path="/users" columns={[oField]} />);

    // The label it brought, the mark of none, and the rows read with the name of each owner
    await expectNames('Beto,-');
    assert.ok(
      aRequests.includes(
        'QUERY /api/api/users {"with":{"owner":{"columns":{"name":true}}},"limit":50,"offset":0}',
      ),
    );
  });

  test('without columns it reads the fields of the table once, beside the rows, with their form type and an enum as a select', async () => {
    // Renders the names of its fields
    const Users = createView(TableController, users => (
      <output>
        {users
          .fields()
          .map(({ name, type = 'text', options }) => `${name}:${type}${options?.values ?? ''}`)
          .join(',')}
      </output>
    ));
    renderApp(<Users path="/users" />);

    // The columns of the table with the form type of theirs, read once with no rows
    await expectNames('id:number,name:text,banned:switch,role:selectadmin,user');
    assert.deepEqual([...aRequests].sort(), [
      'QUERY /api/api/users {"fields":true,"limit":0}',
      'QUERY /api/api/users {"limit":50,"offset":0}',
    ]);
  });

  test('a column without a label says that of its name before the fields of the table answer', async () => {
    // Renders the labels of a column without one and of another with its own
    const aColumns = [{ name: 'name' }, { name: 'age', label: 'app.age' }];
    const Users = createView(TableController, users => (
      <output>
        {users
          .fields()
          .map(({ label }) => label)
          .join(',')}
      </output>
    ));
    renderApp(<Users path="/users" columns={aColumns} />);

    // The first render, with no answer yet, has both
    assert.equal(screen.getByRole('status').textContent, 'nano.label.name,app.age');
    await waitFor(() => assert.equal(aRequests.length, 2));
  });

  test('with columns it reads beside the rows the options of each column with a path, once', async () => {
    // Renders the users with a column of roles from their path
    const Users = createView(TableController, view);
    const aColumns = [{ name: 'name' }, { name: 'role', options: { path: '/roles' } }];
    renderApp(<Users path="/users" columns={aColumns} />);

    // The rows, the fields and the roles at the same time, one request each
    await expectNames('@Ana,@Beto,@Ciro');
    await waitFor(() => assert.equal(aRequests.length, 3));
    assert.deepEqual([...aRequests].sort(), [
      'QUERY /api/api/roles {}',
      'QUERY /api/api/users {"fields":true,"limit":0}',
      'QUERY /api/api/users {"limit":50,"offset":0}',
    ]);
  });

  test('refresh reads again the rows and the options of each column with a path, keeping the rows on screen', async () => {
    // Renders the users with a column of roles and a button to refresh
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.refresh()}>refresh</button>
        <output>{`${users.rows().length} loading ${users.isLoading()}`}</output>
      </>
    ));
    const aColumns = [{ name: 'name' }, { name: 'role', options: { path: '/roles' } }];
    renderApp(<Users path="/users" columns={aColumns} />);
    await expectNames('3 loading false');
    await waitFor(() => assert.equal(aRequests.length, 3));

    // The rows and the roles again, though both were read; the rows never leave
    aRequests.length = 0;
    screen.getByText('refresh').click();
    await expectNames('3 loading false');
    await waitFor(() => assert.equal(aRequests.length, 2));
    assert.deepEqual([...aRequests].sort(), [
      'QUERY /api/api/roles {}',
      'QUERY /api/api/users {"limit":50,"offset":0}',
    ]);
  });

  test('isBusy is on only while a request of its own controller is out', async () => {
    // Renders the users and a table of another path that requests nothing
    class IdleController extends TableController {
      public onMount(): Promise<ApiResponse[]> {
        return Promise.resolve([]);
      }
    }
    const Users = createView(TableController, users => <span>{`users ${users.isBusy()}`}</span>);
    const Idle = createView(IdleController, idle => <span>{`idle ${idle.isBusy()}`}</span>);
    renderApp(
      <>
        <Users path="/users" columns={COLUMNS} />
        <Idle path="/idle" />
      </>,
    );

    // The users are busy while their rows are out, the other never
    await waitFor(() => assert.ok(screen.getByText('users true')));
    assert.ok(screen.getByText('idle false'));
    await waitFor(() => assert.ok(screen.getByText('users false')));
  });

  test('isLoading is on until its rows answer, so a view waits instead of showing none', async () => {
    // Renders whether it is loading, on the first render too
    const Users = createView(TableController, users => (
      <span>{`loading ${users.isLoading()}`}</span>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);

    // Loading before the request goes out, done once it answers
    assert.ok(screen.getByText('loading true'));
    await waitFor(() => assert.ok(screen.getByText('loading false')));
  });

  test('a write keeps isLoading off while isBusy is on, so the rows stay on screen', async () => {
    // Renders a save of Beto, keeping its controller to read it right after the click
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return (
        <>
          <button onClick={() => users.open('edit', USERS[1])}>edit</button>
          <button onClick={() => users.save({ name: 'Bea' })}>save</button>
          <output>{`loading ${users.isLoading()} busy ${users.isBusy()}`}</output>
        </>
      );
    });
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await expectNames('loading false busy false');

    // While the write is out it is busy, not loading; then neither
    screen.getByText('edit').click();
    screen.getByText('save').click();
    assert.deepEqual([oUsers?.isLoading(), oUsers?.isBusy()], [false, true]);
    await expectNames('loading false busy false');
    // Waits for the read after the write too, so it does not reach the next test
    const sWrite = 'PUT /api/api/users/1 {"name":"Bea"}';
    await waitFor(() =>
      assert.ok(
        aRequests.slice(aRequests.indexOf(sWrite)).some(sRequest => sRequest.startsWith('QUERY')),
      ),
    );
  });

  test('more reads the next page while the last came full, and scrolling near the end asks it', async () => {
    // Renders the users two by two, and a scroll at the end of what shows
    class PageController extends TableController {
      protected limit = 2;
    }
    const Users = createView(PageController, users => (
      <>
        <button
          onClick={() => users.scroll({ scrollTop: 100, scrollHeight: 300, clientHeight: 150 })}
        >
          end
        </button>
        <output>{`${users.rows().map(oRow => oRow.name)} ${users.hasMore()} ${users.isBusy()}`}</output>
      </>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await expectNames('Ana,Beto true false');

    // The end reads the second page, short, so there is no more
    screen.getByText('end').click();
    await expectNames('Ana,Beto,Ciro false false');
    screen.getByText('end').click();
    assert.deepEqual(
      aRequests.filter(sRequest => sRequest.includes('"offset":2')),
      ['QUERY /api/api/users {"limit":2,"offset":2}'],
    );
  });

  test('isEmpty is off while its rows load and once they came', async () => {
    // Renders whether it is empty for the users and for a path without rows
    const Table = createView(TableController, users => <span>{`empty ${users.isEmpty()}`}</span>);
    renderApp(<Table path="/users" columns={COLUMNS} />);

    // Not empty while loading, nor once its users came
    assert.ok(screen.getByText('empty false'));
    await waitFor(() => assert.equal(aRequests.length, 2));
    assert.ok(screen.getByText('empty false'));
  });

  test('open shows the form of a row with the values of its inputs, and the row stays while it closes', async () => {
    // Renders whether the form is open, the row's name and the values its form starts with
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.open('edit', USERS[1])}>edit</button>
        <button onClick={users.close}>close</button>
        <output>
          {`${users.opened('edit')} ${users.row().name} ${JSON.stringify(users.values())}`}
        </output>
      </>
    ));
    renderApp(<Users path="/users" columns={[...COLUMNS, { name: 'id', form: false }]} />);
    // Waits for its rows, so their request does not reach the next test
    await waitFor(() => assert.equal(aRequests.length, 2));

    // Opens the form of Beto with the value of its one field: id is only a column
    screen.getByText('edit').click();
    await expectNames('true Beto {"name":"Beto"}');

    // Closed, the row is still Beto, so a view that fades out keeps its title
    screen.getByText('close').click();
    await expectNames('false Beto {"name":"Beto"}');
  });

  test('the id and the dates the backend fills are columns, and inputs only with form: true', async () => {
    // Renders the names of the columns and those of the inputs
    const Notes = createView(TableController, notes => (
      <output>
        {[notes.fields(), notes.inputs()]
          .map(aFields => aFields.map(({ name }) => name).join(','))
          .join(' ')}
      </output>
    ));

    // By the fields of the table, both dates are only columns
    renderApp(<Notes path="/notes" />);
    await expectNames('id,name,banned,role,createdAt,updatedAt name,banned,role');
    cleanup();

    // A column of the view may put one in the form
    const aColumns = [{ name: 'createdAt', form: true }, { name: 'updatedAt' }];
    renderApp(<Notes path="/notes" columns={aColumns} />);
    await expectNames('createdAt,updatedAt createdAt');
  });

  test('isSaving is on only while a write is out, not while its rows are read', async () => {
    // Renders a save of Beto, keeping its controller to read it right after each step
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return (
        <>
          <button onClick={() => users.open('edit', USERS[1])}>edit</button>
          <button onClick={() => users.save({ name: 'Bea' })}>save</button>
          <output>{`busy ${users.isBusy()} saving ${users.isSaving()}`}</output>
        </>
      );
    });
    renderApp(<Users path="/users" columns={COLUMNS} />);

    // Reading its rows it is busy, not saving
    await expectNames('busy true saving false');
    await expectNames('busy false saving false');

    // While the write is out it is saving; then not, and the read after it does not count
    screen.getByText('edit').click();
    screen.getByText('save').click();
    assert.equal(oUsers?.isSaving(), true);
    await waitFor(() => assert.equal(aRequests.length, 3));
    await expectNames('busy false saving false');
  });

  test('write is update of a row with an id, even 0, and create of a new one, which cannot be removed', async () => {
    // Renders buttons that open Ana (id 0) and a new row, and the write of the form with what the user may do
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.open('edit', USERS[0])}>ana</button>
        <button onClick={() => users.open('edit')}>new</button>
        <output>{`${users.write()} ${users.canSave()} ${users.canRemove()}`}</output>
      </>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);
    // Waits for its rows, so their request does not reach the next test
    await waitFor(() => assert.equal(aRequests.length, 2));

    // Without a page's access the user may do anything: Ana is updated or removed, a new row only created
    screen.getByText('ana').click();
    await expectNames('update true true');
    screen.getByText('new').click();
    await expectNames('create true false');
  });

  test('press opens the form of a row only with the key that opens it', async () => {
    // Renders buttons that press Enter and another key on Beto, and whether the form is open
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.press('Escape', USERS[1])}>escape</button>
        <button onClick={() => users.press('Enter', USERS[1])}>enter</button>
        <output>{`${users.opened('edit')} ${users.row().name}`}</output>
      </>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);
    // Waits for its rows, so their request does not reach the next test
    await waitFor(() => assert.equal(aRequests.length, 2));

    // Another key leaves it closed; Enter opens Beto's
    screen.getByText('escape').click();
    await expectNames('false undefined');
    screen.getByText('enter').click();
    await expectNames('true Beto');
  });

  test('save updates the open row or creates one, remove deletes it, then the rows are read again', async () => {
    // Renders buttons that open a row, a new one or its deletion, and save or remove
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.open('edit', USERS[1])}>edit</button>
        <button onClick={() => users.open('edit')}>new</button>
        <button onClick={() => users.open('delete', USERS[2])}>delete</button>
        <button onClick={() => users.save({ name: 'Bea' })}>save</button>
        <button onClick={users.remove}>remove</button>
        <output>{`${users.opened('edit')} ${users.opened('delete')}`}</output>
      </>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await waitFor(() => assert.equal(aRequests.length, 2));

    // Updates the open row, closes the form and reads the rows again
    screen.getByText('edit').click();
    screen.getByText('save').click();
    await expectNames('false false');
    await waitFor(() => assert.equal(aRequests.length, 4));

    // Creates a new one
    screen.getByText('new').click();
    screen.getByText('save').click();
    await waitFor(() => assert.equal(aRequests.length, 6));

    // Deletes the row of the confirmation
    screen.getByText('delete').click();
    screen.getByText('remove').click();
    await waitFor(() => assert.equal(aRequests.length, 8));
    assert.deepEqual(
      aRequests.slice(2).filter(sRequest => !sRequest.startsWith('QUERY')),
      [
        'PUT /api/api/users/1 {"name":"Bea"}',
        'POST /api/api/users {"name":"Bea"}',
        'DELETE /api/api/users/2',
      ],
    );
  });

  test('save sends as null what the row had and the form emptied, not what it never had', async () => {
    // Saves the row with its name emptied, and a new one
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.open('edit', USERS[1])}>edit</button>
        <button onClick={() => users.open('edit')}>new</button>
        <button onClick={() => users.save({ name: undefined, note: undefined })}>save</button>
      </>
    ));
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await waitFor(() => assert.equal(aRequests.length, 2));
    for (const [sButton, sWrite] of [
      ['edit', 'PUT /api/api/users/1 {"name":null}'],
      ['new', 'POST /api/api/users {}'],
    ]) {
      const iBefore = aRequests.length;
      screen.getByText(sButton).click();
      screen.getByText('save').click();
      await waitFor(() => assert.equal(aRequests.length, iBefore + 2));
      assert.ok(aRequests.includes(sWrite));
    }
  });

  test('a page that failed is asked again, and a 401 renders the page again', async () => {
    // Renders the users two by two, the second page failing once as without a session
    class PageController extends TableController {
      protected limit = 2;
    }
    let oUsers: TableController | undefined;
    const Users = createView(PageController, users => {
      oUsers = users;
      return (
        <output>
          {users
            .rows()
            .map(oRow => oRow.name)
            .join(',')}
        </output>
      );
    });
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await expectNames('Ana,Beto');
    await waitFor(() => assert.equal(oUsers?.isBusy(), false));
    const fnRefresh = mock.method(oUsers!.router, 'refresh', () => {});
    iFailed = 401;
    await oUsers?.more();
    assert.equal(fnRefresh.mock.callCount(), 1);
    assert.equal(oUsers?.hasMore(), true);

    // Asked again, it comes
    await oUsers?.more();
    await expectNames('Ana,Beto,Ciro');
  });

  test('a day filters a column without time as it is, and a column with time keeps its start', async () => {
    // The model says which dates have no time
    let oEvents: TableController | undefined;
    const Events = createView(TableController, events => {
      oEvents = events;
      return (
        <output>
          {events
            .fields()
            .map(({ day }) => String(day))
            .join(',')}
        </output>
      );
    });
    renderApp(<Events path="/events" columns={[{ name: 'day' }, { name: 'startsAt' }]} />);
    await expectNames('true,false');
    await waitFor(() => assert.equal(oEvents?.isBusy(), false));

    // Each filters its own way, and its chip reads as its cells
    const oRange = { from: '2026-01-10', to: '2026-01-12' };
    await oEvents?.filter('day', oRange);
    await oEvents?.filter('startsAt', oRange);
    const sLast = aRequests.at(-1)!;
    assert.deepEqual(JSON.parse(sLast.split(' ').slice(2).join(' ')).where, {
      day: { gte: '2026-01-10', lte: '2026-01-12' },
      startsAt: {
        gte: new Date(2026, 0, 10).toISOString(),
        lt: new Date(2026, 0, 13).toISOString(),
      },
    });
    const sDay = oEvents!.cell({ day: '2026-01-10' }, { name: 'day', type: 'date' });
    assert.ok(oEvents?.chips()[0].text.startsWith(`${sDay} – `));
    assert.ok(!sDay.includes('2026-01-10'));
  });

  test('a subclass reads the api store it gives', async () => {
    // Renders the users of another api store
    class AdminUsersController extends TableController {
      protected api = this.stores.admin;
    }
    const Users = createView(AdminUsersController, view);
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await expectNames('@Ana,@Beto,@Ciro');

    assert.deepEqual([...aRequests].sort(), [
      'QUERY /api/admin/users {"fields":true,"limit":0}',
      'QUERY /api/admin/users {"limit":50,"offset":0}',
    ]);
  });

  test('the filters of a column keep what its view gives as the type of its field', async () => {
    // Renders buttons that filter by checks, a range and a search
    const ROLE = { name: 'role', type: 'select', options: { path: '/roles' } };
    const BANNED = { name: 'banned', type: 'switch' };
    const AGE = { name: 'age', type: 'number' };
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return (
        <>
          <button onClick={() => users.check(ROLE, ['1'])}>role</button>
          <button onClick={() => users.check(BANNED, ['true', 'false'])}>banned</button>
          <button onClick={() => users.range(AGE, ['18', ''])}>age</button>
          <button onClick={() => users.search('name', '')}>name</button>
          <output>
            {users
              .filters()
              .map(oField => oField.name)
              .join(',')}
          </output>
        </>
      );
    });
    renderApp(<Users path="/users" columns={[{ name: 'name' }, ROLE, BANNED, AGE]} />);
    await waitFor(() => assert.equal(oUsers?.isLoading(), false));

    // Each column says how it filters, and a switch chooses yes or no
    assert.deepEqual(
      [ROLE, BANNED, AGE, { name: 'name' }].map(oField => oUsers?.filterType(oField)),
      ['checks', 'checks', 'numbers', 'search'],
    );
    assert.deepEqual(
      oUsers?.choices(BANNED).map(({ value }) => value),
      [true, false],
    );

    // The text of a check keeps the value of its choice, a bound its number
    for (const sButton of ['role', 'banned', 'age', 'name']) screen.getByText(sButton).click();
    await expectNames('role,banned,age');
    assert.deepEqual(oUsers?.checked('role'), ['1']);
    assert.deepEqual(oUsers?.chips(), [
      { name: 'role', label: 'i18n.nano.label.role', text: 'Beto' },
      {
        name: 'banned',
        label: 'i18n.nano.label.banned',
        text: 'i18n.nano.table.true, i18n.nano.table.false',
      },
      { name: 'age', label: 'i18n.nano.label.age', text: '18 – …' },
    ]);
    await waitFor(() => assert.equal(aRequests.length, 7));
    assert.deepEqual(JSON.parse(aRequests[6].split(' ').slice(2).join(' ')).where, {
      role: { in: [1] },
      age: { gte: 18 },
    });
  });

  test('the menu of a column opens one at a time, and a sort or a search closes it, not a check', async () => {
    // Renders the users and keeps its controller
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return <output>{`${users.menuOpened('name')} ${users.menuOpened('role')}`}</output>;
    });
    renderApp(<Users path="/users" columns={COLUMNS} />);
    await expectNames('false false');

    // Opening another closes the first, and the same again closes it
    oUsers?.toggleMenu('name');
    oUsers?.toggleMenu('role');
    await expectNames('false true');
    oUsers?.toggleMenu('role');
    await expectNames('false false');

    // A check leaves it open; a search and a sort close it
    oUsers?.toggleMenu('name');
    oUsers?.check({ name: 'role', options: { values: ['admin'] } }, ['admin']);
    await expectNames('true false');
    oUsers?.search('name', 'an');
    await expectNames('false false');
    oUsers?.toggleMenu('name');
    oUsers?.sort('name', 'asc');
    await expectNames('false false');
    await waitFor(() => assert.equal(aRequests.length, 5));
  });

  test('actions are the routes under its path the access grants a POST, and run posts the id of the row', async () => {
    // Renders the users with an access of actions of its path and of others
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return (
        <output>{`${users.actions()} ${users.opened('edit')} ${users.opened('run')} ${users.pending()}`}</output>
      );
    });
    const oAccess = {
      '/users': { read: true },
      '/users/ban': { create: true },
      '/users/unban': { read: true },
      '/users/ban/later': { create: true },
      '/roles/ban': { create: true },
    } as const;
    renderApp(
      <AccessProvider access={oAccess}>
        <Users path="/users" columns={COLUMNS} />
      </AccessProvider>,
    );
    await expectNames('ban false false ');
    await waitFor(() => assert.equal(oUsers?.isLoading(), false));

    // Confirming opens it over the form of the row, and cancelling goes back to the form
    oUsers?.open('edit', USERS[1]);
    oUsers?.confirm('ban');
    await expectNames('ban true true ban');
    oUsers?.cancel();
    await expectNames('ban true false ban');

    // Running it posts the row's id, then closes the confirmation and the form
    oUsers?.confirm('ban');
    aRequests.length = 0;
    await oUsers?.run();
    assert.equal(aRequests[0], 'POST /api/api/users/ban {"id":1}');
    await expectNames('ban false false ban');
    await waitFor(() => assert.equal(aRequests.length, 2));
  });

  test('a row with its own actions offers those the access grants, and the link one gives opens to copy', async () => {
    // Renders the link an action gave
    let oUsers: TableController | undefined;
    const Users = createView(TableController, users => {
      oUsers = users;
      return <output>{`${users.actions()} ${users.opened('link')} ${users.link()}`}</output>;
    });
    const oAccess = {
      '/users': { read: true },
      '/users/ban': { create: true },
      '/users/invite': { create: true },
      '/users/reinvite': { create: true },
    } as const;
    renderApp(
      <AccessProvider access={oAccess}>
        <Users path="/users" columns={COLUMNS} />
      </AccessProvider>,
    );
    await waitFor(() => assert.equal(oUsers?.isLoading(), false));

    // Only those of the row, but one the access does not grant
    oUsers?.open('edit', { ...USERS[1], actions: ['invite', 'uninvite', 'ban'] });
    await expectNames('invite,ban false ');

    // Its link stays open over the table until it closes
    oUsers?.confirm('invite');
    await oUsers?.run();
    await expectNames(`invite,ban true ${LINK}`);
    assert.equal(oUsers?.opened('edit'), false);
    oUsers?.cancel();
    await expectNames(`invite,ban false ${LINK}`);
  });

  test('sort and filter read the rows with the where of each type and one sort', async () => {
    // Renders buttons that sort and filter by fields of every kind
    const FIELDS = [
      { name: 'name' },
      { name: 'role', type: 'select' },
      { name: 'banned', type: 'switch' },
      { name: 'age', type: 'number' },
      { name: 'createdAt', type: 'date' },
    ];
    const Users = createView(TableController, users => (
      <>
        <button onClick={() => users.sort('name', 'asc')}>asc</button>
        <button onClick={() => users.sort('name', 'desc')}>desc</button>
        <button onClick={() => users.filter('name', 'an')}>name</button>
        <button onClick={() => users.filter('role', ['admin'])}>role</button>
        <button onClick={() => users.filter('banned', [false])}>banned</button>
        <button onClick={() => users.filter('age', { from: 18 })}>age</button>
        <button onClick={() => users.filter('createdAt', { from: '2026-11-01', to: '2026-11-26' })}>
          date
        </button>
        <button onClick={() => users.filter('name', undefined)}>clear</button>
        <button onClick={() => users.clearFilters()}>clear all</button>
        <output>{`${users.sorted('name')} ${users.filters().map(oField => oField.name)}`}</output>
      </>
    ));
    renderApp(<Users path="/users" columns={FIELDS} />);
    await waitFor(() => assert.equal(aRequests.length, 2));

    // A sort, the other direction instead, and the same again stops it
    for (const [iClick, sButton] of ['asc', 'desc', 'desc'].entries()) {
      screen.getByText(sButton, { selector: 'button' }).click();
      await waitFor(() => assert.equal(aRequests.length, 3 + iClick));
    }
    assert.deepEqual(aRequests.slice(2), [
      'QUERY /api/api/users {"orderBy":{"name":"asc"},"limit":50,"offset":0}',
      'QUERY /api/api/users {"orderBy":{"name":"desc"},"limit":50,"offset":0}',
      'QUERY /api/api/users {"limit":50,"offset":0}',
    ]);

    // Every filter at once, the days of the date whole in the user's time zone
    for (const sButton of ['name', 'role', 'banned', 'age', 'date'])
      screen.getByText(sButton).click();
    await expectNames('undefined name,role,banned,age,createdAt');
    await waitFor(() => assert.equal(aRequests.length, 10));

    // They may arrive in any order: the last one sent is the longest, with every filter
    const [sLast] = aRequests.slice(5).sort((sA, sB) => sB.length - sA.length);
    assert.deepEqual(JSON.parse(sLast.split(' ').slice(2).join(' ')).where, {
      name: { ilike: '%an%' },
      role: { in: ['admin'] },
      banned: false,
      age: { gte: 18 },
      createdAt: {
        gte: new Date(2026, 10, 1).toISOString(),
        lt: new Date(2026, 10, 27).toISOString(),
      },
    });

    // Without a value it stops filtering by the field
    screen.getByText('clear').click();
    await expectNames('undefined role,banned,age,createdAt');
    await waitFor(() => assert.equal(aRequests.length, 11));

    // All the filters stop at once
    screen.getByText('clear all').click();
    await expectNames('undefined ');
    await waitFor(() => assert.equal(aRequests.length, 12));
    assert.equal(aRequests[11], 'QUERY /api/api/users {"limit":50,"offset":0}');
  });
});
