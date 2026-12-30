// First: Testing Library needs the DOM when it loads
import './dom';
import './env';
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AccessProvider } from '@nano-app/frontend';
import { DataTable } from '../src/components/collection';
import { COLUMNS_VAR } from '../src/const';
import TestApp from './provider';

const PORT = 4202;

// Users of the backend, and the requests it received
const USERS = [
  { id: 1, name: 'Ana', age: 30 },
  { id: 2, name: 'Beto', age: 41 },
  { id: 3, name: 'Ciro', age: 25, actions: ['reinvite', 'uninvite'] },
];

// Link the backend gives to an invitation
const LINK = 'https://nano.app/login?invitation=abc';
const aRequests: string[] = [];

// Whether the backend grants the read of `/private`
let isGranted = false;

// How the backend fails the reads of `/broken`, or only those of its fields or its rows; without it, it answers
let oFailure: { status?: number; body?: string; only?: 'fields' | 'rows' } | undefined;

// Backend of the api store: keeps each request and answers the users
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`);

    // No permission on `/private` until it is granted
    if (oReq.url?.endsWith('/private') && !isGranted) {
      const sError = JSON.stringify({ success: false, message: 'nano.error.forbidden' });
      return oRes.writeHead(403, { 'content-type': 'application/json' }).end(sError);
    }

    // Fails `/broken` as the test says, without an answer when it has no status
    const sRead = JSON.parse(sBody || '{}').fields ? 'fields' : 'rows';
    if (oReq.url?.endsWith('/broken') && oFailure && (oFailure.only ?? sRead) === sRead) {
      if (!oFailure.status) return oReq.socket.destroy();
      return oRes.writeHead(oFailure.status).end(oFailure.body);
    }

    // The columns when asked, no rows on `/empty`, or the users
    const isFields = JSON.parse(sBody || '{}').fields;
    const aValues = oReq.url?.endsWith('/empty') ? [] : USERS;
    const oResult = isFields
      ? {
          values: [],
          fields: [
            { name: 'name', type: 'string' },
            { name: 'age', type: 'number' },
          ],
        }
      : { values: aValues };
    const isInvite = oReq.url?.endsWith('/users/reinvite');
    const sAnswer = JSON.stringify({ success: true, result: isInvite ? { url: LINK } : oResult });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

// Columns of the table: the name, and the age in the formatter's years, with its own width
const COLUMNS = [
  { name: 'name', label: 'nano.login.email' },
  { name: 'age', display: 'years', width: '20rem' },
];

before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
after(() => oBackend.close());

afterEach(() => {
  cleanup();
  aRequests.length = 0;
});

/** Renders the table of the users and waits for its rows and its fields, each from its own request */
async function renderTable(): Promise<void> {
  render(
    <TestApp>
      <DataTable path="/users" columns={COLUMNS} />
    </TestApp>,
  );
  await waitFor(() => assert.ok(screen.getByText('Beto')));
  await waitFor(() => assert.ok(screen.getByText('i18n.nano.label.age')));
}

test('DataTable shows a column per field and a row per item, each cell as its display writes it', async () => {
  await renderTable();

  // The label of the first column, the default label of the field of the table, and the formatted age
  assert.ok(screen.getByText('Email'));
  assert.ok(screen.getByText('i18n.nano.label.age'));
  assert.ok(screen.getByText('41 years'));
  assert.ok(aRequests.includes('QUERY /api/api/users {"limit":50,"offset":0}'));

  // The width of the type of the first column, the own one of the second, and a cell whole on hover
  const sColumns = screen.getByRole('table').style.getPropertyValue(COLUMNS_VAR);
  assert.match(sColumns, /column-text.*, 1fr\) minmax\(20rem, 1fr\)$/);
  assert.equal(screen.getByText('41 years').title, '41 years');
});

test('DataTable without columns shows those of the table, and a row that invites to create the first one', async () => {
  render(
    <TestApp>
      <DataTable path="/empty" />
    </TestApp>,
  );

  // The columns of the table with their default labels, and the empty row
  await waitFor(() => assert.ok(screen.getByText('No data to show.')));
  assert.ok(screen.getByText('Name'));
  assert.ok(screen.getByText('i18n.nano.label.age'));
});

test('DataTable without permission to read says so, and its refresh shows the rows once it is granted', async () => {
  render(
    <TestApp>
      <DataTable path="/private" />
    </TestApp>,
  );

  // The text in place of the skeleton and of the empty one, with the refresh ready to try again
  await waitFor(() => assert.ok(screen.getByText('You do not have permission to see this data.')));
  assert.equal(screen.queryByText('No data to show.'), null);
  const oRefresh = screen.getByLabelText<HTMLButtonElement>('Refresh');
  await waitFor(() => assert.equal(oRefresh.disabled, false));

  // Granted, the refresh reads the columns and the rows
  isGranted = true;
  fireEvent.click(oRefresh);
  await waitFor(() => assert.ok(screen.getByText('Beto')));
  assert.ok(screen.getByText('Name'));
  assert.equal(screen.queryByText('You do not have permission to see this data.'), null);

  // Taken away again, the rows it had read leave the screen
  isGranted = false;
  await waitFor(() => assert.equal(oRefresh.disabled, false));
  fireEvent.click(oRefresh);
  await waitFor(() => assert.ok(screen.getByText('You do not have permission to see this data.')));
  assert.equal(screen.queryByText('Beto'), null);
});

// Each way a read fails
const ERROR = JSON.stringify({ success: false, message: 'nano.error.internal' });
const FAILURES = {
  'a 500': { status: 500, body: ERROR },
  'a 401': { status: 401, body: ERROR },
  'no answer': {},
  'an answer that is not JSON': { status: 502, body: 'Bad gateway' },
  'a 500 only to its fields': { status: 500, body: ERROR, only: 'fields' as const },
  'a 500 only to its rows': { status: 500, body: ERROR, only: 'rows' as const },
};

for (const [sFailure, oFails] of Object.entries(FAILURES)) {
  test(`DataTable with ${sFailure} says it could not read, and its refresh brings its columns and rows, which stay if it fails again`, async () => {
    oFailure = oFails;
    render(
      <TestApp>
        <DataTable path="/broken" />
      </TestApp>,
    );

    // The text in place of the skeleton, with the refresh ready, and no request after the first two
    await waitFor(() => assert.ok(screen.getByText('The data could not be read.')));
    const oRefresh = screen.getByLabelText<HTMLButtonElement>('Refresh');
    await waitFor(() => assert.equal(oRefresh.disabled, false));
    assert.equal(screen.queryByText('No data to show.'), null);
    assert.equal(aRequests.length, 2);

    // Back, the refresh reads the columns and the rows
    oFailure = undefined;
    fireEvent.click(oRefresh);
    await waitFor(() => assert.ok(screen.getByText('Beto')));
    assert.ok(screen.getByText('Name'));
    assert.equal(screen.queryByText('The data could not be read.'), null);

    // Failing again, what it had read stays
    oFailure = oFails;
    await waitFor(() => assert.equal(oRefresh.disabled, false));
    aRequests.length = 0;
    fireEvent.click(oRefresh);
    await waitFor(() => assert.equal(aRequests.length, 1));
    await waitFor(() => assert.equal(oRefresh.disabled, false));
    assert.ok(screen.getByText('Beto'));
    assert.equal(screen.queryByText('The data could not be read.'), null);
  });
}

test('DataTable sorts a column from its header, telling it to assistive tech, and searches it on Enter, closing its menu, and a chip removes the filter', async () => {
  await renderTable();

  // Its header opens the sort and the search of the column
  fireEvent.click(screen.getByText('Email'));
  await waitFor(() => assert.ok(screen.getByText('Sort Z → A')));
  fireEvent.click(screen.getByText('Sort Z → A'));
  await waitFor(() => assert.equal(aRequests.length, 3));
  await waitFor(() => assert.ok(!screen.queryByText('Sort Z → A')));
  assert.equal(screen.getAllByRole('columnheader')[0].getAttribute('aria-sort'), 'descending');

  // Enter in the search reads the rows that have its text
  fireEvent.click(screen.getByText('Email'));
  await waitFor(() => assert.ok(screen.getByPlaceholderText('Search')));
  const oSearch = screen.getByPlaceholderText('Search');
  fireEvent.change(oSearch, { target: { value: 'be' } });
  fireEvent.submit(oSearch);
  await waitFor(() => assert.equal(aRequests.length, 4));
  assert.equal(
    aRequests[3],
    'QUERY /api/api/users {"where":{"name":{"ilike":"%be%"}},"orderBy":{"name":"desc"},"limit":50,"offset":0}',
  );

  // Its filter shows as a chip, whose button removes it
  await waitFor(() => assert.ok(screen.getByText('Email: be')));
  fireEvent.click(screen.getByText('Email: be').parentElement!.querySelector('button')!);
  await waitFor(() => assert.ok(!screen.queryByText('Email: be')));
  await waitFor(() => assert.equal(aRequests.length, 5));
});

test('DataTable leaves out a hidden column until its check in the bar shows it, a number at the right', async () => {
  render(
    <TestApp>
      <DataTable
        path="/users"
        columns={[COLUMNS[0], { ...COLUMNS[1], type: 'number', hidden: true }]}
      />
    </TestApp>,
  );
  await waitFor(() => assert.ok(screen.getByText('Beto')));

  // The age is out of the table, but has its check in the bar
  assert.ok(!screen.queryByText('i18n.nano.label.age'));
  fireEvent.click(screen.getByLabelText('Columns'));
  await waitFor(() => assert.ok(screen.getByLabelText('i18n.nano.label.age')));

  // Its check shows the column, its cells at the right
  fireEvent.click(screen.getByLabelText('i18n.nano.label.age'));
  await waitFor(() => assert.ok(screen.getByText('41 years')));
  assert.equal(screen.getByText('41 years').style.textAlign, 'right');
});

test('DataTable clears every filter at once from the bar when two or more filter its rows', async () => {
  await renderTable();

  // Searches a column
  fireEvent.click(screen.getByText('Email'));
  await waitFor(() => assert.ok(screen.getByPlaceholderText('Search')));
  const oSearch = screen.getByPlaceholderText('Search');
  fireEvent.change(oSearch, { target: { value: 'be' } });
  fireEvent.submit(oSearch);
  await waitFor(() => assert.ok(!screen.queryByPlaceholderText('Search')));

  // Filters the age, a number of the table, from a bound
  fireEvent.click(screen.getByText('i18n.nano.label.age'));
  await waitFor(() => assert.ok(screen.getByLabelText('From')));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '4' } });
  fireEvent.click(screen.getByText('Apply').closest('button')!);
  await waitFor(() => assert.ok(!screen.queryByLabelText('From')));

  // Its button stops both and reads the rows without them
  await waitFor(() => assert.ok(screen.getByText('Clear filters')));
  fireEvent.click(screen.getByText('Clear filters'));
  await waitFor(() => assert.ok(!screen.queryByText('Email: be')));
  assert.ok(!screen.queryByText('Clear filters'));
  await waitFor(() =>
    assert.equal(aRequests.at(-1), 'QUERY /api/api/users {"limit":50,"offset":0}'),
  );
});

test('DataTable opens the form of a row on a click, and an empty one to create', async () => {
  await renderTable();

  // A click on a row opens its form with its values and the button to delete it
  fireEvent.click(screen.getByText('Beto'));
  await waitFor(() => assert.ok(screen.getByText('Edit')));
  assert.ok(screen.getByDisplayValue('Beto'));
  fireEvent.click(screen.getByText('Actions'));
  assert.ok(await screen.findByText('Delete'));

  // Cancel closes it, and Create opens an empty form, titled and sent with Create, without the button to delete
  fireEvent.click(screen.getByText('Cancel'));
  fireEvent.click(screen.getByText('Create'));
  await waitFor(() => assert.equal(screen.getAllByText('Create').length, 3));
  assert.ok(!screen.queryByDisplayValue('Beto'));
});

test('DataTable shows only what the access of the page grants: no create, no save, no delete', async () => {
  // Renders the users for a user who may only read them
  render(
    <TestApp>
      <AccessProvider access={{ '/users': { read: true } }}>
        <DataTable path="/users" columns={COLUMNS} />
      </AccessProvider>
    </TestApp>,
  );
  await waitFor(() => assert.ok(screen.getByText('Beto')));

  // No button to create; a row opens its form without save nor delete
  assert.ok(!screen.queryByText('Create'));
  fireEvent.click(screen.getByText('Beto'));
  await waitFor(() => assert.ok(screen.getByText('Edit')));
  assert.ok(!screen.queryByText('Save'));
  assert.ok(!screen.queryByText('Delete'));
});

test('DataTable runs an action of the access from the menu of a row, after its confirmation', async () => {
  // Renders the users for a user who may ban them
  render(
    <TestApp>
      <AccessProvider access={{ '/users': { read: true }, '/users/ban': { create: true } }}>
        <DataTable path="/users" columns={COLUMNS} />
      </AccessProvider>
    </TestApp>,
  );
  await waitFor(() => assert.ok(screen.getByText('Beto')));

  // The menu of the row offers the action, and its confirmation runs it
  fireEvent.click(screen.getByText('Beto'));
  fireEvent.click(await screen.findByText('Actions'));
  fireEvent.click(await screen.findByText('Ban'));
  await waitFor(() =>
    assert.ok(
      screen.getByText('The user will not be able to sign in, and their open sessions are closed.'),
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ban' }));
  await waitFor(() => assert.ok(aRequests.includes('POST /api/api/users/ban {"id":2}')));
});

test('DataTable offers the actions a row brings, and shows the link one gives to copy it', async () => {
  const oAccess = {
    '/users': { read: true },
    '/users/invite': { create: true },
    '/users/reinvite': { create: true },
    '/users/uninvite': { create: true },
  } as const;
  render(
    <TestApp>
      <AccessProvider access={oAccess}>
        <DataTable path="/users" columns={COLUMNS} />
      </AccessProvider>
    </TestApp>,
  );

  // An invitation in force is sent again or cancelled; the button that closes the panel has a name
  fireEvent.click(await screen.findByText('Ciro'));
  fireEvent.click(await screen.findByText('Actions'));
  assert.ok(await screen.findByText('Cancel invitation'));
  assert.ok(!screen.queryByText('Invite'));
  assert.equal(screen.getAllByRole('button', { name: 'Cancel' }).length, 2);

  // Its confirmation sends it, and the new link shows
  fireEvent.click(screen.getByText('Resend invitation'));
  fireEvent.click(await screen.findByRole('button', { name: 'Resend invitation' }));
  assert.ok(await screen.findByDisplayValue(LINK));
  assert.ok(screen.getByRole('button', { name: 'Copy link' }));
  assert.ok(aRequests.includes('POST /api/api/users/reinvite {"id":3}'));
});
