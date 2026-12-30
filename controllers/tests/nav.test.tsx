// First: Testing Library needs the DOM when it loads
import './dom';
import './env/nav';
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { createView } from '@nano-app/frontend';
import { NavController } from '../src';
import TestApp from './provider';

/** Navigation with two links, the open flag and a button per method */
const Nav = createView(NavController, nav => (
  <nav>
    <output>{`${nav.isActive('/accounts')} ${nav.isActive('/settings')} ${nav.isToggled()}`}</output>
    <button onClick={nav.toggle}>toggle</button>
    <button onClick={nav.close}>close</button>
    <button onClick={nav.collapse}>collapse</button>
    <span>{`${nav.isCollapsed()} ${nav.isRail()}`}</span>
  </nav>
));

/** Title of the current page */
const Heading = createView(NavController, nav => <h1>{nav.title()}</h1>);

describe('nav', () => {
  afterEach(cleanup);

  test('isActive is on for the link of the current page; toggle opens and close closes', () => {
    // Renders the navigation on /accounts
    render(
      <PathnameContext.Provider value="/accounts">
        <TestApp>
          <Nav />
        </TestApp>
      </PathnameContext.Provider>,
    );
    assert.equal(screen.getByRole('status').textContent, 'true false false');

    // Opens the menu, then closes it
    fireEvent.click(screen.getByText('toggle'));
    assert.equal(screen.getByRole('status').textContent, 'true false true');
    fireEvent.click(screen.getByText('close'));
    assert.equal(screen.getByRole('status').textContent, 'true false false');
  });

  test('collapse makes the desktop navbar a rail, and the menu of a phone opened shows it whole', () => {
    // Renders the navigation, open by default
    render(
      <TestApp>
        <Nav />
      </TestApp>,
    );
    assert.ok(screen.getByText('false false'));

    // Collapses it to the rail, then opens the menu over it
    fireEvent.click(screen.getByText('collapse'));
    assert.ok(screen.getByText('true true'));
    fireEvent.click(screen.getByText('toggle'));
    assert.ok(screen.getByText('true false'));
  });

  test('title is the text of the page, else of the closest page above, never with an id', () => {
    // Renders the title of a path
    const fnTitle = (sPath: string) => {
      cleanup();
      render(
        <PathnameContext.Provider value={sPath}>
          <TestApp>
            <Heading />
          </TestApp>
        </PathnameContext.Provider>,
      );
      return screen.getByRole('heading').textContent;
    };

    // The pages with a text, and the detail of a user under one
    const sId = '3f0c8a52-6f0e-4a8e-9b0e-2f6f1f7f9d11';
    assert.equal(fnTitle('/'), 'Home');
    assert.equal(fnTitle('/admin/users'), 'Users');
    assert.equal(fnTitle(`/admin/users/${sId}`), 'Users');

    // Without any text, the key of its first page
    assert.equal(fnTitle(`/notes/${sId}`), 'i18n.nano.page.notes');
  });
});
