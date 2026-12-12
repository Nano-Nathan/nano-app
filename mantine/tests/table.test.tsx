// First: Testing Library needs the DOM when it loads
import './dom';
import './env';
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AccessProvider } from '@nano-app/frontend';
import { DataTable } from '../src/components/collection';
import TestApp from './provider';

const PORT = 4202;

// Users of the backend, and the requests it received
const USERS = [
  { id: 1, name: 'Ana', age: 30 },
  { id: 2, name: 'Beto', age: 41 },
];
const aRequests: string[] = [];

// Backend of the api store: keeps each request and answers the users
const oBackend = createServer((oReq, oRes) => {
  let sBody = '';
  oReq.on('data', oChunk => (sBody += oChunk));
  oReq.on('end', () => {
    aRequests.push(`${oReq.method} ${oReq.url} ${sBody}`);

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
    const sAnswer = JSON.stringify({ success: true, result: oResult });
    oRes.writeHead(200, { 'content-type': 'application/json' }).end(sAnswer);
  });
});

// Columns of the table: the name, and the age in the formatter's years
const COLUMNS = [
  { name: 'name', label: 'nano.login.email' },
  { name: 'age', display: 'years' },
];

before(() => new Promise<void>(fnResolve => oBackend.listen(PORT, fnResolve)));
after(() => oBackend.close());

afterEach(() => {
  cleanup();
  aRequests.length = 0;
});

/** Renders the table of the users and waits for its rows */
async function renderTable(): Promise<void> {
  render(
    <TestApp>
      <DataTable path="/users" columns={COLUMNS} />
    </TestApp>,
  );
  await waitFor(() => assert.ok(screen.getByText('Beto')));
}

test('DataTable shows a column per field and a row per item, each cell as its display writes it', async () => {
  await renderTable();

  // The label of the first column, the text of its key without one, and the formatted age
  assert.ok(screen.getByText('Email'));
  assert.ok(screen.getByText('i18n.age'));
  assert.ok(screen.getByText('41 years'));
  assert.equal(aRequests[0], 'QUERY /api/api/users {"limit":50,"offset":0}');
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

test('DataTable sorts a column from its header, telling it to assistive tech, and searches it on Enter, closing its menu, and a chip removes the filter', async () => {
  await renderTable();

  // Its header opens the sort and the search of the column
  fireEvent.click(screen.getByText('Email'));
  await waitFor(() => assert.ok(screen.getByText('Sort Z → A')));
  fireEvent.click(screen.getByText('Sort Z → A'));
  await waitFor(() => assert.equal(aRequests.length, 2));
  await waitFor(() => assert.equal(screen.queryByText('Sort Z → A'), null));
  assert.equal(screen.getAllByRole('columnheader')[0].getAttribute('aria-sort'), 'descending');

  // Enter in the search reads the rows that have its text
  fireEvent.click(screen.getByText('Email'));
  await waitFor(() => assert.ok(screen.getByPlaceholderText('Search')));
  const oSearch = screen.getByPlaceholderText('Search');
  fireEvent.change(oSearch, { target: { value: 'be' } });
  fireEvent.submit(oSearch);
  await waitFor(() => assert.equal(aRequests.length, 3));
  assert.equal(
    aRequests[2],
    'QUERY /api/api/users {"where":{"name":{"ilike":"%be%"}},"orderBy":{"name":"desc"},"limit":50,"offset":0}',
  );

  // Its filter shows as a chip, whose button removes it
  await waitFor(() => assert.ok(screen.getByText('Email: be')));
  fireEvent.click(screen.getByText('Email: be').parentElement!.querySelector('button')!);
  await waitFor(() => assert.equal(screen.queryByText('Email: be'), null));
  await waitFor(() => assert.equal(aRequests.length, 4));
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
  assert.equal(screen.queryByText('i18n.age'), null);
  fireEvent.click(screen.getByLabelText('Columns'));
  await waitFor(() => assert.ok(screen.getByLabelText('i18n.age')));

  // Its check shows the column, its cells at the right
  fireEvent.click(screen.getByLabelText('i18n.age'));
  await waitFor(() => assert.ok(screen.getByText('41 years')));
  assert.equal(screen.getByText('41 years').style.textAlign, 'right');
});

test('DataTable clears every filter at once from the bar when two or more filter its rows', async () => {
  await renderTable();

  // Searches a column, then another one
  for (const [sHeader, sText] of [
    ['Email', 'be'],
    ['i18n.age', '4'],
  ]) {
    fireEvent.click(screen.getByText(sHeader));
    await waitFor(() => assert.ok(screen.getByPlaceholderText('Search')));
    const oSearch = screen.getByPlaceholderText('Search');
    fireEvent.change(oSearch, { target: { value: sText } });
    fireEvent.submit(oSearch);
    await waitFor(() => assert.equal(screen.queryByPlaceholderText('Search'), null));
  }

  // Its button stops both and reads the rows without them
  await waitFor(() => assert.ok(screen.getByText('Clear filters')));
  fireEvent.click(screen.getByText('Clear filters'));
  await waitFor(() => assert.equal(screen.queryByText('Email: be'), null));
  assert.equal(screen.queryByText('Clear filters'), null);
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
  assert.equal(screen.queryByDisplayValue('Beto'), null);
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
  assert.equal(screen.queryByText('Create'), null);
  fireEvent.click(screen.getByText('Beto'));
  await waitFor(() => assert.ok(screen.getByText('Edit')));
  assert.equal(screen.queryByText('Save'), null);
  assert.equal(screen.queryByText('Delete'), null);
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
