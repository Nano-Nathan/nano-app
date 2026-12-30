# @nano-app/backend

The Express 5 server: file routes, plugins, PostgreSQL through Drizzle and Better Auth.

```bash
pnpm add @nano-app/backend
```

- Node.js 22.23.4, 24.22.1 or 26.12.1 and newer, or Bun 1.4.4 and newer (`bun src/app.ts`). ESM only.
- Drizzle, `pg` and Better Auth are optional and loaded only when turned on.

## Exports

| Export                             | Purpose                                                                             |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| `createNanoApp(config?)`           | Creates and starts the app.                                                         |
| `createRoute(route)`               | Types a route file.                                                                 |
| `createPlugin(creator)`            | Types a plugin factory and its options.                                             |
| `createPluginCallbacks(callbacks)` | Types the callbacks of a plugin (`createPluginCallbacks<{ db: MyDb }>` types `db`). |
| `NanoError`                        | The error type.                                                                     |
| `Model`                            | Base class of a source of records with crud's contract. See [Model](#model).        |

Types: `Request` (Express), `ApiResponse`, `ApiPromise`, `RouteEntry`, `HandlerParams`, `NanoObject`, `PluginConfig`, `PluginOptions`, `PluginCallbacks`, `ModelField`, `FieldType`, `ModelAction`, `ModelContext`, `ModelValidations`.

### @nano-app/backend/drizzle

`authUser`: the users of Better Auth (`id`, `name`) as the view `auth_user` of the app, read only, to relate a table to its user. Export it from the schema, so `drizzle-kit` creates it, and relate to it:

```ts
import { authUser } from '@nano-app/backend/drizzle';

export { authUser };

export const relations = defineRelations({ payment, authUser }, r => ({
  payment: { user: r.one.authUser({ from: r.payment.userId, to: r.authUser.id }) },
}));
```

- A table of the app cannot live in a `nano_*` schema; a view can read it.

`nanoTable(name, columns, extraConfig?)`: Drizzle's `pgTable` with two more columns, `createdAt` and `updatedAt` (`created_at` and `updated_at`, `timestamptz`, not null, `now()` by default). Drizzle sets `updatedAt` on each update made with it; an update in plain SQL does not.

```ts
import { nanoTable } from '@nano-app/backend/drizzle';

export const note = nanoTable('note', { id: serial().primaryKey(), title: text().notNull() });
```

- On a table that already has rows, both columns take the time of the change that adds them.
- `columns` is an object and `extraConfig` answers an array; a table in a `pgSchema` uses Drizzle's own.

## createNanoApp

```ts
createNanoApp({ port: 3000, routesDir: 'src/routes' });
```

Every option is optional.

| Option      | Default                                 | Description                                                                          |
| ----------- | --------------------------------------- | ------------------------------------------------------------------------------------ |
| `port`      | `3000`                                  | Listening port.                                                                      |
| `listener`  | `() => {}`                              | Called once the server is listening.                                                 |
| `settings`  | `{ "trust proxy": <private networks> }` | Values for `app.set()`, key by key. See [Client IP](#client-ip).                     |
| `packages`  | see [packages](#packages)               | The base middlewares.                                                                |
| `routesDir` | `"src/routes"`                          | Folder of your routes, relative to `cwd`.                                            |
| `database`  | none                                    | See [database](#database).                                                           |
| `auth`      | none                                    | See [auth](#auth).                                                                   |
| `plugins`   | `{}`                                    | `{ before: [], after: [] }`: plugins mounted before and after your routes, in order. |

### packages

`morgan`, `cors`, `helmet`, `rateLimit`, `compression`, `express` (`express.json` options) and `urlencoded`. Each one you set replaces its default whole, and the others keep theirs. `false` disables one.

| Package       | Default | Notes                                                                                                                                      |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `morgan`      | on      | Logs `:timestamp \| :method :path :status` to stdout, synchronously. `:path` has no query string; use `:url` in `format` for the full URL. |
| `cors`        | on      | `cors` options.                                                                                                                            |
| `helmet`      | on      | `helmet` options.                                                                                                                          |
| `rateLimit`   | off     | `{ capacity, refillPerSecond, message }`, defaults `100`, `1`, `nano.error.tooManyRequests`.                                               |
| `compression` | off     | `true` to turn it on when no proxy compresses.                                                                                             |

`rateLimit` limits every request per client IP, Better Auth's endpoints too. Each request spends a token of the client's bucket, which refills over time. Without a token it answers `429` with `message` and `Retry-After`. The addresses of an IPv6 `/56` are one client. Buckets live in the memory of each process.

### Client IP

By default the backend reads `X-Forwarded-For` only when the request comes from loopback or a private network (`127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`), and takes the last address that is not one of them. Better Auth gets the same networks as `advanced.ipAddress.trustedProxies`.

| Case                         | Settings                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A public proxy (a CDN)       | Its addresses in `settings['trust proxy']` ([Express values](https://expressjs.com/en/guide/behind-proxies.html)) and in `advanced.ipAddress.trustedProxies`. |
| No proxy, or one not trusted | `settings: { 'trust proxy': false }` and `advanced.ipAddress.trustedProxies: []`.                                                                             |

## createRoute

Each `*.route.ts` under `routesDir` default-exports `createRoute`. **The file path is the URL**: `index.route.ts` → `/`, `api/users.route.ts` → `/api/users`.

```ts
export default createRoute({
  expression: '/:id',
  public: false,
  permissions: { note: ['read'] },
  callbacks: { onBefore: async (req, method, params) => ({}) },
  GET: async (req, params) => ({ result: { id: req.params.id } }),
  DELETE: { handler: remove, permissions: { note: ['delete'] } },
});
```

| Key                                     | Description                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `expression`                            | Appended to the path as is, in Express syntax: `/:id`, `{/:id}` for optional.                   |
| `public`                                | With Better Auth, answers without a session and checks no permissions.                          |
| `permissions`                           | Permissions of Better Auth's admin plugin the methods ask for. See [Permissions](#permissions). |
| `callbacks`                             | `onInit(params)` once when mounted; `onBefore(req, method, params)` before every request.       |
| `GET`, `POST`, `PUT`, `DELETE`, `QUERY` | A handler, or `{ handler, permissions }`.                                                       |

- Any other key, or an invalid value, stops the startup with the file and what is wrong.
- Only the default export is read: the file may export functions beside it, for its handlers and for code outside it, such as a job of the scheduler (`export async function sendMails(db) {…}`).
- An undeclared method answers `405` `nano.error.methodNotAllowed`.
- What `onBefore` returns reaches the handler as `params.onBeforeResult` (`{}` without `onBefore`).

### Handler

`(req, params) => Promise<ApiResponse>`. `params` is read-only:

| Param            | Description                                                                         |
| ---------------- | ----------------------------------------------------------------------------------- |
| `options`        | The plugin's `options`.                                                             |
| `db`             | The Drizzle client of the app or the plugin; `undefined` without a database.        |
| `relations`      | The `relations` of that database: each table by its name (`relations.note.table`).  |
| `session`        | Better Auth's `{ user, session }`, also on a public route when the request has one. |
| `onBeforeResult` | What `onBefore` returned.                                                           |

### ApiResponse

```ts
type ApiResponse<T> = {
  status?: number; // HTTP status, 200 by default; not sent in the body
  success?: boolean; // set by the framework: status < 400
  result?: T;
  message?: string; // a key of the app's texts
  type?: 'success' | 'info' | 'warning' | 'error'; // how its message shows; without it, by success
};
```

A write returns the item as it is after it: `POST` the created item, `PUT` the updated item, `DELETE` the deleted item.

## Errors

The 404 and the error handler are mounted last. Anything a handler throws becomes an `ApiResponse`:

| Thrown                                                     | Answer                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| `{ status: 409, message: 'notes.exists' }`                 | `409 { success: false, type: "error", message: "notes.exists" }`       |
| `'notes.nameRequired'`                                     | `400 { success: false, type: "error", message: "notes.nameRequired" }` |
| `{ status: 422, message: 'notes.check', type: 'warning' }` | `422 { success: false, type: "warning", … }`                           |
| an error of Better Auth's API (`auth.api.*`)               | its status, `nano.auth.<code>`; a 5xx as the next row                  |
| `new Error('boom')`, a Postgres error                      | `500 nano.error.internal`, logged to stderr                            |
| a request to an unknown path                               | `404 nano.error.notFound`                                              |

The framework's message keys are `nano.error.*` (`notFound`, `methodNotAllowed`, `invalidBody`, `tooLarge`, `repeated`, `inUse`, `internal`, `requestFailed`, `notAuthenticated`, `forbidden`, `tooManyRequests`) and `nano.auth.*`.

## database

Turns on Drizzle on `DATABASE_URL`. Install `drizzle-orm@rc` and `pg`, and `drizzle-kit@rc` for `push`: nano-app needs Drizzle 1.0, still a release candidate.

```ts
createNanoApp({ database: { relations: defineRelations(schema), push: true } });
```

| Key         | Description                                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `relations` | What `defineRelations` gives of your tables. A `pgSchema` they use is exported from the module too.                                          |
| `push`      | `true` applies the tables at startup with drizzle-kit's push, only to the schemas they use. A change that would lose data stops the startup. |
| `migrate`   | The folder `drizzle-kit generate` writes: its pending migrations run at startup, before `push`.                                              |
| any other   | Passed to Drizzle as its options.                                                                                                            |

- The startup fails without `DATABASE_URL`.
- A Postgres lock covers the migrations and the push of every database, across replicas.
- One pool serves the app, Better Auth and every plugin. It connects on its first query.
- Each `nano_*` Postgres schema is reserved for the plugin of its name (`nano_auth` for Better Auth): a table of yours in one fails the startup.

## auth

Better Auth's options, everything but `database`. Install `better-auth`, `kysely` and `pg`, and set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.

```ts
createNanoApp({ auth: { emailAndPassword: { enabled: true } } });
```

- It uses the pool of `DATABASE_URL`: the startup fails without it.
- Its tables live in the Postgres schema `nano_auth`. `auth.database` says how they are applied, `{ push: true }` by default: `push` adds what new options need and never drops; `migrate` is a folder of Drizzle migrations of them (`npx auth generate --adapter drizzle`, then `drizzle-kit generate`).
- Its endpoints are mounted at its `basePath` (`/auth` by default), before the plugins and your routes, and stay public.
- The `url` that `emailAndPassword.sendResetPassword` gets goes straight to the frontend: the `redirectTo` of the request with `?token=`, not through the backend, which stays private. `redirectTo` must be an origin of `trustedOrigins`.
- `POST /auth/check-reset-token` with `token` says whether the link of a reset still works, without using it: `400 nano.auth.INVALID_TOKEN` when it is used or expired.
- Its endpoints answer an `ApiResponse`: `{ success: true, result: <Better Auth's answer> }`, and a failure `{ success: false, type: 'error', message: 'nano.auth.<code>', code }` with its status. Redirects go as they are, and `api.getSession` keeps Better Auth's answer.
- With it on, every route of the app and of every plugin needs a session: `401 nano.error.notAuthenticated` without one.
- Extra user fields go in `user.additionalFields`.
- `orderBy.users` is the default order of the [users](#users), by one field: `orderBy: { users: { name: 'asc' } }`.
- In production, Better Auth limits sign-in, sign-up and password reset per client IP.

### Permissions

A route asks for permissions of Better Auth's [admin plugin](https://www.better-auth.com/docs/plugins/admin). Add `admin({ ac, roles })` to `auth.plugins`. A user without them gets `403 nano.error.forbidden`.

- `permissions` of the route apply to every method that is a plain function. `{ handler, permissions }` replaces them for one method.
- Without any, a session is enough.
- A public route checks none. Without Better Auth nothing checks them.
- With Better Auth but without its admin plugin, a session is enough, and the startup warns of each route that asks for them.

### Access

`GET <basePath>/get-session` also answers `access`: what the user of the session may do, by the path of each route (without its expression) and the action of each method (`GET` and `QUERY` `read`, `POST` `create`, `PUT` `update`, `DELETE` `delete`). Only the granted actions, as `true`:

```json
{ "user": {…}, "session": {…}, "access": { "/auth/users": { "read": true, "create": true }, "/notes": { "read": true } } }
```

- It checks the same permissions the routes ask, with the role of the user; a route without them, or public, is granted to any session.
- Worked out once per role, after every route is mounted. It is what the UI shows: each request is still checked.

### Standard users

The first admin of the app and the invitations, each off without its option. The invitations need Better Auth's admin plugin and `emailAndPassword.enabled`, and the first admin needs the invitations with `sendInvitation`: the startup fails without them. The highest role is the `adminRoles` of that plugin (`admin` by default).

| Option                       | Default  | Description                                                                                           |
| ---------------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| `admin.email`                | none     | Real email of the first admin. Without it nobody is created.                                          |
| `invitations`                | off      | Turns them on.                                                                                        |
| `invitations.login`          | required | Url of the login their links open (`https://app.com/login`), which gets `?invitation=` and `&email=`. |
| `invitations.sendInvitation` | none     | `({ email, role, url })`: sends the link of an invitation.                                            |

- A user is created without a way to sign in: a password or an account of a provider registers it. With invitations on, that first time needs the link of its invitation. Until then Google answers `nano.auth.INVITATION_REQUIRED`, and a reset of the password answers as for an email without a user and mails nothing.
- An invitation lasts 7 days, works once and only for the email its user has; a new one replaces it. The [actions on the users](#users) invite, send again and cancel.
- `POST /auth/accept-invitation` with `invitation` (its token), `email`, `password` and `name` registers the user, who keeps its id, its role and its data, and opens its session. `/auth/sign-in/social` takes the token in its `additionalData`. Another email answers `403 nano.auth.INVITATION_EMAIL` and does not use it; a link used, cancelled, replaced or expired, `403 nano.auth.INVITATION_REQUIRED`.
- Nobody signs up: `/auth/sign-up/email` always answers `403 nano.auth.INVITATION_REQUIRED`.
- The first admin is created at startup only when there are no users, with the first of the `adminRoles`, and is mailed its invitation. While it is not registered, a startup without an invitation in force mails another. A mail that fails is logged without its link, and the app starts the same.
- With invitations on, a provider that gives an email as verified signs in the registered user of that email, verified or not here: `account.accountLinking.requireLocalEmailVerified` is `false` unless the app sets it.

### Users

With the admin plugin in `auth.plugins`, `<basePath>/users` manages its users with the contract of crud, for `DataTable` of `@nano-app/mantine`:

| Request                     | Answer                                                              | Permission     |
| --------------------------- | ------------------------------------------------------------------- | -------------- |
| `GET /auth/users`           | The list in `result`: `{ values }`                                  | `user: list`   |
| `GET /auth/users/<id>`      | One user                                                            | `user: list`   |
| `QUERY /auth/users{/<id>}`  | The list, filtered and sorted by the body                           | `user: list`   |
| `POST /auth/users`          | The created user                                                    | `user: create` |
| `PUT /auth/users/<id>`      | The updated user                                                    | `user: update` |
| `DELETE /auth/users/<id>`   | The deleted user                                                    | `user: delete` |
| `POST /auth/users/ban`      | Bans the user of `{ id }`: it cannot sign in and its sessions close | `user: ban`    |
| `POST /auth/users/unban`    | Unbans the user of `{ id }`                                         | `user: ban`    |
| `POST /auth/users/invite`   | Invites the user of `{ id }`: `{ url }`, the link, mailed too       | `user: create` |
| `POST /auth/users/reinvite` | The same, in the place of the invitation in force                   | `user: create` |
| `POST /auth/users/uninvite` | Cancels the invitation of the user of `{ id }`, who stays           | `user: create` |

- It is a [Model](#model): `fields: true` in a `QUERY` body adds the fields of the user with their type; a user that does not exist answers `404`.
- Reads go through Better Auth's `internalAdapter`, past the checks of the admin plugin: the route asks `user: list` itself. Writes call the admin plugin with the session of the request: Better Auth checks it too.
- `POST` takes `email`, `role` and, optionally, `name` (the email without it) and `password`; `PUT` the fields to change, `null` to empty one that is not required.
- The last five are actions on a user, as any route under the path of a table that takes a `POST` of `{ id }` (`DataTable` offers them from its access). Each user of a list brings in `actions` the names of those that apply to it; any other answers `400` `nano.error.notApplicable`, and `404` when the user does not exist.
- Nobody bans oneself nor changes their own role. The three of the invitations exist with [`invitations`](#standard-users) on, only for the `adminRoles`: `invite` without one in force, `reinvite` and `uninvite` with it, none for a registered user. No list shows a link.
- `QUERY` takes the body of crud over the fields of the user: `where` with a value (its equality) or `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in` and `ilike` as `%x%` (without case), as many as needed; `orderBy` with one field; `limit` and `offset`. Without `limit`, `100`. Dates compare in ISO. Each value is of the type of its field, and `ilike` is only for texts. Anything else answers `400` `nano.error.invalidBody`.
- A list whose body brings no `orderBy` takes `auth.orderBy.users`; the one of the body replaces it, an empty one (`{}`) too. A field the user lacks, or more than one, stops the startup. Better Auth sorts by one field: users with the same value have no fixed order between pages.

### Roles

With the admin plugin, `<basePath>/roles` lists its roles with the contract of crud, for a `select` with `options: { path: '/auth/roles' }`. They are the `roles` of its options, or its default ones (`admin`, `user`): they live in code, so the list is read-only.

| Request                    | Answer                                                                | Permission   |
| -------------------------- | --------------------------------------------------------------------- | ------------ |
| `GET /auth/roles`          | The list in `result`: `{ values }`, each `{ id, name }` with its name | `user: list` |
| `GET /auth/roles/<id>`     | One role                                                              | `user: list` |
| `QUERY /auth/roles{/<id>}` | The same; its body does not filter them                               | `user: list` |

## Model

A source of records with crud's contract on `{/:id}`: crud's tables, Better Auth's users and roles, or any of the app. A subclass fills its source; `route()` gives the `RouteEntry`, for a route file (`export default new ApiKeys().route();`) or the `routes` of a plugin.

| Request                | Calls                       | Answer                                                         |
| ---------------------- | --------------------------- | -------------------------------------------------------------- |
| `GET`, `QUERY`         | `list(query, context)`      | `{ values }`; with `fields: true` in the body, also `fields()` |
| `GET`, `QUERY` `/<id>` | `read(id, query, context)`  | The record, `404` without it                                   |
| `POST`                 | `create(body, context)`     | The created record                                             |
| `PUT /<id>`            | `update(id, body, context)` | The updated record, `404` without it                           |
| `DELETE /<id>`         | `remove(id, context)`       | The deleted record, `404` without it                           |

- `fields(params)`, `list` and `permissions(action)` are abstract. `read` takes the first of `list` with `where: { id }` by default; `create`, `update` and `remove` answer `405` unless the subclass has them.
- `fields()` answers `ModelField[]`: `{ name, type, options?, day? }`, `type` one of `string`, `number`, `boolean`, `date`, `json`, `options` the values of an enum, and `day: true` a date without time.
- Each method asks `permissions(action)` of its action: `read`, `create`, `update` or `delete`.
- A list without `limit` brings `100`, and without `orderBy` takes the `orderBy` field of the subclass, none by default.
- The body goes through `schema(action, params)`, `validations[action]` by default (`ModelValidations`: `read`, `create`, `update`): one that breaks it answers `400` `nano.error.invalidBody`. Without a schema it goes as it came.
- `context` is `{ req, params }`: the request and the params of the route (`db`, `relations`, `session`). `init(params)` runs once when the route mounts.

## createPlugin

```ts
export default createPlugin((oOptions: MyOptions) => ({
  name: 'hello',
  basePath: '/hello',
  routesDir: resolve(dirname(fileURLToPath(import.meta.url)), 'routes'),
  routes: { '/extra': createRoute({ GET: handler }) },
  database: { relations },
  options: { greeting: oOptions.greeting },
  callbacks: { onMount: async params => {} },
}));
```

| Key         | Description                                                                 |
| ----------- | --------------------------------------------------------------------------- |
| `name`      | Its name. Its tables may live in the Postgres schema `nano_<name>`.         |
| `basePath`  | Its default base path. The app moves it with `plugin({ basePath })`.        |
| `routesDir` | A real directory of `*.route.ts` files, loaded with `jiti`.                 |
| `routes`    | Routes made in code, by path. A path in both takes the one in `routes`.     |
| `database`  | Its own `relations`, `push`, `migrate`. Without it, it gets the app's `db`. |
| `options`   | Reaches every callback and handler of its routes in `params.options`.       |
| `callbacks` | `onMount(params)`: once, after its database and before its endpoints.       |

The endpoints of one plugin have no guaranteed order: one route's `onInit` must not depend on another's.

### Mount order

```
base middlewares → Better Auth → before plugins → your routes → after plugins → 404 → error handler
```
