# @nano-app/controllers

Ready controllers for `@nano-app/frontend`. No markup and no styles: write the view, or take it from [`@nano-app/mantine`](./mantine).

```bash
pnpm add @nano-app/frontend @nano-app/controllers
```

- `@nano-app/frontend` 0.16, Next 16.3 and React 19 or newer, as peer dependencies.

```ts
import { AuthController, TableController } from '@nano-app/controllers';
```

## Common to every controller

| Member        | Description                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `root`        | Path of its state.                                                                                                     |
| `state`       | Store of its state, `app` by default: `protected state = this.stores.ui;`.                                             |
| `api`         | The api store it reads, `api` by default: `protected api = this.stores.admin;`.                                        |
| `isToggled()` | Its on/off flag under `root` (a mode, a drawer).                                                                       |
| `toggle()`    | Switches the flag.                                                                                                     |
| `isBusy()`    | Whether a request of this controller is out, counted at `<root>/requests` of `api`; of the whole store without `root`. |

- A request of a controller answered `401` or `403` renders the page again (`router.refresh()`), so its session and its access are the backend's: a page that asks a session goes to its login once it ended.

- Options are `protected` fields set by a subclass. A field without a default is `abstract`.
- Change a method by extending: `class X extends AuthController`, the original through `super`.

## AuthController

Sign-up, sign-in, invitation, password reset and sign-out with Better Auth of the `api` store's backend.

| Field        | Default               |
| ------------ | --------------------- |
| `kind`       | `'email'`             |
| `home`       | the prop, or `/`      |
| `login`      | the prop, or `/login` |
| `token`      | the prop              |
| `invitation` | the prop              |

| Method                    | Description                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `signIn(body, kind)`      | `POST /auth/sign-in/<kind>`. On `success`, goes to the `url` of the result (a provider) or to `home`.                                                              |
| `signInWith(provider)`    | `signIn` with a social provider and, from its link, the `invitation`.                                                                                              |
| `signUp(body, kind)`      | `POST /auth/sign-up/<kind>`. Same as `signIn`.                                                                                                                     |
| `signOut()`               | `POST /auth/sign-out`. On `success`, loads `login` again, so nothing read stays in the browser.                                                                    |
| `requestReset(email)`     | `POST /auth/request-password-reset` with `redirectTo`, `login` of this origin. On `success`, the message `nano.login.resetSent` and `signIn`.                      |
| `resetPassword(password)` | `POST /auth/reset-password` with the token of the link. On `success`, the message `nano.login.passwordChanged` and `signIn`.                                       |
| `accept(values)`          | `POST /auth/accept-invitation` with the `invitation` of the link and `values`: `name`, `email` and `password`. Same as `signIn`.                                   |
| `mode()`, `show(mode)`    | Its mode: `signIn` (the default), `signUp`, `forgot`, `reset` (the default with `token`), or `accept` (with `invitation`).                                         |
| `send(values)`            | What its mode asks: signs in, signs up with the email as the name unless `values` bring one, asks the reset link, sets the new password or accepts the invitation. |

- `signIn` and `signUp` send `callbackURL: home` and `errorCallbackURL`, the current page. The token of a reset link comes as the prop `token` (`createLoginPage` reads it from `?token=` on the server), so the first render is already `reset`. When its view mounts, an `?error=` (of a provider, or `INVALID_TOKEN` of a reset link) becomes the message `nano.auth.<error>`, and both are dropped from the URL. The token of a reset link goes to `POST /auth/check-reset-token`: one used or expired shows its message and the mode `forgot`.
- Values beyond `email`, `password` and `name` are kept only when the backend declares them in `auth.user.additionalFields`.
- Better Auth checks the `Origin` of every `POST`: add the frontend's URL to its `trustedOrigins`.
- The reset link is mailed by the backend's `auth.emailAndPassword.sendResetPassword` (see the `mail` plugin); without it the request answers `nano.auth.RESET_PASSWORD_DISABLED`.
- The token of an invitation leaves the URL too. See [Standard users](./backend#standard-users).
- State: `/auth/mode` of `app`, `/auth/requests` of `api`.

## FieldController

The controller of a field view. Props: `form` (the form's name) and `field` (its config).

| Method          | Description                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value()`       | The value kept, through `format`.                                                                                                                         |
| `change(value)` | Keeps the value, through `parse`, and validates it.                                                                                                       |
| `error()`       | The text of the first rule the value breaks.                                                                                                              |
| `label()`       | The text of the field's `label` key.                                                                                                                      |
| `placeholder()` | The text of `placeholder`, else of `nano.form.placeholder.<type>` (`text`, `email`, `password`, `number`, `select`, `date`; any other type takes `text`). |

## OptionsController

A `FieldController` of a field that chooses among options (`Select`): fixed values or the list of a path. Besides the methods of `FieldController`:

| Member      | Description                                                                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api`       | The api store of the options, `api` by default: `protected api = this.stores.admin;`.                                                                                                                                     |
| `options()` | The items of `options.path`, read with `QUERY {}` the first time a view mounts it, while the store does not have them (`result.values`), or `options.values` each as its value and its text, as `{ value, label }` texts. |

- `change` keeps the value of the item it chose, of its own type (a numeric `id` as a number); its own `parse` goes first.

### FormField

| Key           | Description                                                                                                                                                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`        | Key of its value.                                                                                                                                                                                                                                                                                                                                            |
| `type`        | Type of its view, `text` by default. `number` keeps a numeric text as a number.                                                                                                                                                                                                                                                                              |
| `label`       | Key of the text of its label.                                                                                                                                                                                                                                                                                                                                |
| `placeholder` | Key of the text of its placeholder; by default the one of its type.                                                                                                                                                                                                                                                                                          |
| `validation`  | A zod schema. Its messages are keys of the texts.                                                                                                                                                                                                                                                                                                            |
| `format`      | What the view shows of the value kept, in the form.                                                                                                                                                                                                                                                                                                          |
| `display`     | Method of the app's `Formatter` that writes it in a cell of a table (`money`); its `type` by default.                                                                                                                                                                                                                                                        |
| `parse`       | What to keep of what the view gives.                                                                                                                                                                                                                                                                                                                         |
| `options`     | `{ path, value, label }`: the items of a field of `OptionsController`, from the `api` store; `value` and `label` are the keys of an item, `id` and `name` by default. `{ values }` instead gives fixed values, with no request, each shown as it comes (an enum of the model too); to translate one, define `nano.option.<name>.<value>` in the app's texts. |
| `form`        | `false` keeps it only as a column of `TableController`, out of its form.                                                                                                                                                                                                                                                                                     |
| `relation`    | Relation of its table (Drizzle's, `defineRelations`) that brings the item of its value: `user` for `userId`. Its table reads with each row the item's `options.label` (`name` by default) with crud's `with`, and its cell shows it, with no limit of the options.                                                                                           |
| `hidden`      | `true` leaves it out of the columns `TableController` shows (`visible()`) until the user shows it; it stays in its form.                                                                                                                                                                                                                                     |
| `width`       | Width of its column in a table (`20rem`), the least it takes; the one of its type by default.                                                                                                                                                                                                                                                                |
| any other     | Passed as is to its view (`disabled`).                                                                                                                                                                                                                                                                                                                       |

- `USER_COLUMN` is the field of a row's user: `userId`, a select of `/auth/users` that shows its name through the relation `user` ([`authUser`](./backend#nano-appbackenddrizzle)). Spread it to change a key (`{ ...USER_COLUMN, hidden: true }`).
- An empty text or `null` is kept as `undefined`; `TableController` sends as `null` the ones its row had.
- State: `/form/<form>/values/<name>` and `/form/<form>/errors/<name>` of `app`.
- To show only the field's messages, put `noValidate` on the `<form>`.

## FormController

A form from a list of fields. Props: `name`, `fields`, `onSubmit`, `values` (the values it starts with, optional), `clear` (empties its values and errors when its view unmounts, `false` by default), and `components` unless a subclass sets them.

| Field        | Description                                     |
| ------------ | ----------------------------------------------- |
| `components` | The view of each field type: `{ text: Input }`. |

| Method          | Description                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `fields()`      | The view of each field, in order: the view of its `type`, or of `text`. Neither stops the render.        |
| `submit(event)` | Stops the browser's submit, validates every field, and calls `onSubmit(values)` when none breaks a rule. |
| `reset()`       | Empties the values and the errors.                                                                       |

A rule between fields (a password and its repeat) goes in `onSubmit`. `name` and `fields` are set once per form.

## ListController

The rows of a backend path, read with `QUERY` when its view mounts, filtered and sorted as its state says. Props: `path`, the backend path it reads, and `columns` (`FormField[]`), optional: each goes over the field of the table of its name, so it gives only what changes (`display`, `hidden`, `relation`, a column the table lacks); its state goes to `/list<path>` of `app`. It reads lists as crud answers them: `result: { values }`. Without `columns` it also reads, once, the table's fields with crud's `fields`; with them, at the same time as the rows, the list of each column with `options.path` that the store does not have yet, so a select of ids shows and edits its items without another request.

Its columns come from `ColumnsController` (`display/Columns.controller.ts`), which it extends: `fields()`, `cell()`, `allowed()`, and the reading of the fields or the options. `ListController` adds the rows, their pages, sort and filters. Every request it sends when its view mounts comes from `protected requests()`, sent at once by `onMount()`: a subclass adds its own there.

| Method                   | Description                                                                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rows()`                 | The rows of every page read, with its filters and its sort: `result.values` of each answer.                                                                                                                                                                                     |
| `sort(field, direction)` | Sorts by `field` (`asc` or `desc`); the same direction again stops sorting. One field at a time. Reads the rows.                                                                                                                                                                |
| `sorted(field)`          | The direction of the sort of `field`; none when the rows are not sorted by it.                                                                                                                                                                                                  |
| `filter(field, value)`   | Filters by `value` of `field`; without one stops filtering by it. Reads the rows.                                                                                                                                                                                               |
| `filtered(field)`        | The value `field` filters by; none without its filter.                                                                                                                                                                                                                          |
| `filters()`              | The fields that filter the rows.                                                                                                                                                                                                                                                |
| `clearFilters()`         | Stops every filter, then reads the rows again.                                                                                                                                                                                                                                  |
| `filterType(field)`      | How the column of `field` filters: `checks` (select and switch), `numbers`, `dates`, or `search` (any other type).                                                                                                                                                              |
| `choices(field)`         | The choices of `field` to filter by, each `{ value, label }`: yes and no (`nano.table.true`, `false`) for a switch, else its options.                                                                                                                                           |
| `check(field, texts)`    | Filters by the choices of `field` whose value reads as one of `texts`; none stops filtering by it. Reads the rows.                                                                                                                                                              |
| `checked(field)`         | The text of each choice `field` filters by.                                                                                                                                                                                                                                     |
| `range(field, bounds)`   | Filters by `field` between `[from, to]`, each parsed as its type, `''` or `null` open; both open stops filtering by it. Reads the rows.                                                                                                                                         |
| `search(field, text)`    | Filters by `text` of `field`; an empty one stops filtering by it. Reads the rows.                                                                                                                                                                                               |
| `chips()`                | Each filter as a view shows it: `{ name, label, text }`, the text the labels of its choices, its text, or `from – to` as its cells write them, with `…` for an open bound.                                                                                                      |
| `toggleMenu(field)`      | Opens the menu of the column of `field`, closing any other, or closes it when it is open.                                                                                                                                                                                       |
| `closeMenu()`            | Closes the menu of a column; `sort`, `search` and `range` close it too, `check` does not.                                                                                                                                                                                       |
| `menuOpened(field)`      | Whether the menu of the column of `field` is open.                                                                                                                                                                                                                              |
| `fields()`               | Its columns: every field of the table, or each of `columns` over the field of its name; labeled `nano.label.<name>`, also before they load, and typed `number`, `switch` (boolean) or `date` by its type, an enum a `select` of its `options.values`; text for the rest.        |
| `shown()`                | The names of the columns it shows: those given to `show()`, else every column but those with `hidden`. Its state is `<root>/shown`; a reload goes back to the default.                                                                                                          |
| `show(names)`            | Shows only the columns of `names`.                                                                                                                                                                                                                                              |
| `visible()`              | The columns of `fields()` it shows (`shown()`), in their order.                                                                                                                                                                                                                 |
| `cell(row, field)`       | The text of a cell: for a field with `relation`, the label of the item its row brought; for a field with `options`, the `label` of the item its value points to (a user by its id); else the value as the `Formatter` of the tree writes it, by its `display`, else its `type`. |
| `tone(row, field)`       | The tone of a cell, as `tone()` of the `Formatter` gives it by its `display`, else its `type`; `undefined` without one.                                                                                                                                                         |
| `isLoading()`            | Whether its rows of the current query have not answered yet, nor the fields of the table or the options of its columns with `options.path`; a write (`isBusy()`) does not count, and a failed read (`error()`) is not loading.                                                  |
| `isEmpty()`              | Whether it read its rows and there are none.                                                                                                                                                                                                                                    |
| `error()`                | The key of the text of why it has nothing to show: `nano.table.forbidden` after a `403`, `nano.table.error` when the read of its first page or of its fields failed and it has none from before; `rows()` is empty meanwhile.                                                   |
| `allowed(action)`        | Whether the user may do `action` (`create`, `update`, `delete`) on its `path`, as `can(path, action)`.                                                                                                                                                                          |
| `hasMore()`              | Whether its last page came full (`limit` rows), so there may be more.                                                                                                                                                                                                           |
| `more()`                 | Reads the next page, unless the last came short or a request is out. One that fails is asked again the next time.                                                                                                                                                               |
| `scroll(box)`            | Calls `more()` when what is left to scroll of `box` (`scrollTop`, `scrollHeight`, `clientHeight`; an element gives them) is less than what shows.                                                                                                                               |
| `refresh()`              | Reads again every page read, with its filters and its sort, and the options of its columns with `options.path`, even when already read; its rows stay meanwhile. The fields of the table too, when their read failed.                                                           |

A filter becomes crud's `where` by the `type` of its field, as `FIELD_TYPES` (`controllers/src/const.ts`) says: `select` takes the values marked as `in`; `switch` equals the one marked, and both marked do not filter; `number` takes `{ from, to }` as `gte` and `lte`; `date` takes `{ from, to }` of `YYYY-MM-DD` as `gte` the start of `from` and `lt` the start of the day after `to`, in the user's time zone and sent in ISO, or both days as they are (`gte`, `lte`) when the model marks the field `day`, a date without time; any other type, `ilike` `%value%`. Its sort and filters are `<root>/sort` and `<root>/filters` of `app`; a subclass reads its rows again with `read()`.

It reads by pages of `limit` rows (`protected limit = 50`), with `offset`; how many it read is `<root>/pages`. A sort or a filter goes back to the first page; `read()`, after a write, reads again every page read.

## TableController

A `ListController` whose rows open a form to create, edit and delete them, for `DataTable` of `@nano-app/mantine`. Its `columns` are also the fields of its form, with their `validation`, but those with `form: false` and, unless they say `form: true`, `id`, `createdAt` and `updatedAt`, which the backend fills; its state goes to `/table<path>` of `app`. Besides the methods of `ListController`:

| Method               | Description                                                                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open(action, row?)` | Opens over `row` the form (`edit`; empty without it), or over the form the confirmation of its deletion (`delete`) or of an action (`run`), or the link one gave (`link`).             |
| `opened(action)`     | Whether the form (`edit`) the confirmation (`delete`, `run`) or the link of an action (`link`) is open; the form stays open under a confirmation.                                      |
| `press(key, row)`    | Opens the form of `row` when `key` is `Enter` (`OPEN_KEY`), as a click does.                                                                                                           |
| `row()`              | The row last opened, `{}` for a new one. It stays after `close()`, so a view keeps its title while it fades out.                                                                       |
| `write()`            | The write its form does: `update` of `row()` when it has an `id` (`0` too), `create` of a new one. `save()` sends it.                                                                  |
| `canSave()`          | Whether the user may do `write()`.                                                                                                                                                     |
| `canRemove()`        | Whether `row()` exists and the user may delete it.                                                                                                                                     |
| `isSaving()`         | Whether a write of `save()` or `remove()` is out; its reads do not count, unlike `isBusy()`.                                                                                           |
| `inputs()`           | The fields of its form: its columns but those with `form: false`.                                                                                                                      |
| `values()`           | The values its form starts with: those of its inputs in `row()`, so a write sends nothing else.                                                                                        |
| `save(values)`       | `PUT <path>/<id>` of `row()`, or `POST <path>` for a new one.                                                                                                                          |
| `remove()`           | `DELETE <path>/<id>` of `row()`.                                                                                                                                                       |
| `link()`             | The `url` the last action gave.                                                                                                                                                        |
| `cancel()`           | Closes the confirmation, back to the form under it, or the link.                                                                                                                       |
| `close()`            | Closes the form and the confirmation; a write that succeeds calls it.                                                                                                                  |
| `actions()`          | The actions on a row: each route under `path` the page's access grants `create` (`/users/ban` gives `ban`), one level down; when `row()` brings `actions`, only those, in their order. |
| `confirm(action)`    | Opens the confirmation of `action` on the row opened (`opened('run')`).                                                                                                                |
| `pending()`          | The action of the confirmation.                                                                                                                                                        |
| `run()`              | Runs the action of the confirmation: `POST <path>/<action>` with `{ id }` of the row; then, as a write, closes and reads the rows again. A `url` in its result opens as a link.        |

After a write that succeeds it closes the form and reads the rows again. The form's name is `table<path>`.

## ProgressController

Whether the app waits, for `Progress` of `@nano-app/mantine`: a request of any api store is out (the `/requests` each one counts), or a plain click on a link of the app to another path was followed and its page has not arrived. Its state goes to `/progress` of `app`; it listens to the document's clicks while mounted.

| Method           | Description                                                                          |
| ---------------- | ------------------------------------------------------------------------------------ |
| `isActive()`     | Whether a request of any store is out or a page is on its way.                       |
| `leave(event)`   | Marks a page on its way: a plain click on a link of the app to another path.         |
| `arrive()`       | Marks the page arrived; its view calls it when the path changes.                     |
| `sync(progress)` | Calls `progress.start()` while a request is out, `progress.complete()` once none is. |

## NavController

| Method           | Description                                                                 |
| ---------------- | --------------------------------------------------------------------------- |
| `isActive(href)` | Whether `href` is the current page.                                         |
| `title()`        | Text of the page, `nano.page<path with dots>`, else of the one above it.    |
| `isCollapsed()`  | Whether the navbar of a desktop is collapsed to its rail.                   |
| `collapse()`     | Collapses the navbar of a desktop to its rail, or opens it again.           |
| `isRail()`       | Whether the navbar shows only its icons: collapsed, and not open as a menu. |
| `close()`        | Closes the menu of a phone.                                                 |

Its flag is the menu of a phone open, at `/nav/isToggled` of `app`; the navbar of a desktop collapsed, at `/nav/isCollapsed`.

## MessageController

The `/message/list` of every api store: each answer with a `message` and each failed request.

| Method          | Description                                  |
| --------------- | -------------------------------------------- |
| `items()`       | Every message, newest first.                 |
| `remove(index)` | Removes the one at that index of `items()`.  |
| `clear()`       | Removes them all.                            |
| `last()`        | The newest.                                  |
| `dismiss()`     | Removes the newest.                          |
| `flush(fnShow)` | Gives each one to `fnShow` and removes them. |

Each message has its `type`: `success`, `info`, `warning` or `error`.
