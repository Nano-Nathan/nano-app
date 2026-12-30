# @nano-app/mantine

[Mantine](https://mantine.dev) for `@nano-app/frontend`: the root layout, the views of `@nano-app/controllers` and ready pages.

```bash
pnpm add @nano-app/mantine @nano-app/frontend @nano-app/controllers @mantine/core @mantine/dates @mantine/hooks @mantine/notifications @mantine/nprogress dayjs
```

- `@mantine/*` 9, `@nano-app/frontend` 0.16, `@nano-app/controllers` 0.13, Next 16.3 and React 19 or newer, as peer dependencies.
- Two imports: the layouts and pages from `@nano-app/mantine/server` (`import { createLayout, createShell } from '@nano-app/mantine/server'`), in server components; the views from `@nano-app/mantine` (`import { Form } from '@nano-app/mantine'`), also in client components.

## createLayout

The root layout: `<html>` in the user's locale, the color scheme script, Mantine's styles, `MantineProvider`, `NanoAppProvider` and the toasts.

```tsx
// src/app/layout.tsx
export default createLayout({ lang: 'es', provider: { theme } });
```

| Option          | Description                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lang`          | The locale of the app (`es`, `es-AR`) until the user picks one with `setLocale`: the html's language, the texts, the dates and the `Formatter`.        |
| `currency`      | ISO 4217 code of the app's money (`ARS`): `money` of the `Formatter` writes in it an amount whose row has no `currency`.                               |
| `className`     | Classes of the html: the `variable` of each `next/font`, so the fonts load with the page; the theme reads them (`fontFamily: 'var(--font-text)'`).     |
| `colorScheme`   | `light`, `dark` or `auto` (default), until the user picks one.                                                                                         |
| `provider`      | Props of `MantineProvider` (`theme`…).                                                                                                                 |
| `notifications` | Props of Mantine's `Notifications`: `position` (`top-right`), `autoClose` (`3000`), `limit`…                                                           |
| `formatter`     | The app's subclass of `Formatter` of `@nano-app/frontend`, from a `'use client'` file: it writes the cells of `DataTable`. The framework's by default. |

- The layout reads the locale cookie, so every page is dynamic.
- Start `theme.ts` with `'use client'`: a theme with functions fails on the server otherwise.
- nano-app's theme sits under the app's. Every text is in the text's color; titles of any kind (`Title`, modals, drawers, the brand of the shell) take the headings' font and weight, and the sizes of its scale: the page `h2`, modals, drawers and the brand `h3`, notifications `h5`; the headers of a table's columns are `sm`, dimmed, on a neutral band. Every other text is `sm` (`Text` and `Anchor`), and the views give no size, radius or weight of their own: corners, sizes and weights come from the theme. The primary color is only on what acts (buttons, icons, the active link, focus); the ground is a neutral gray, cards the body, and borders and lines a neutral tint of the text. Corners are `md` everywhere, cards included, as the browser's window; `Paper` and `Card` are solid, glass when an app sets `veil` under `100%`, with a neutral border and a soft shadow (`shadow`); `Drawer` opens at the right, `md` wide, a solid card whose body fills its height, its title apart by a line; `Modal` fades in centered over a light overlay that blurs the page, as one solid card on the ground of the app under the same veil as the glass cards, fixed to the screen so it shows the part of the ground behind it as strong as they do (a fade, since a transform would undo the fixed ground), its title centered and apart by a line; it has no close button. Tables scroll without bars and fill the height they are given; they are a grid whose header, body and rows share the columns (`subgrid`, widths from the content), so only the body scrolls, under the header; and their rows are split by Mantine's lines (`withRowBorders`), take its neutral tint on hover (`highlightOnHover`) and the primary color's outline on focus (the rules of `NANO_CSS`, in the layout's `<head>`, for the class `nano-table`). Dimmed texts and red buttons reach a 4.5:1 contrast; on light, so do the placeholders of inputs, and their borders 3:1 (dark, focus and error keep Mantine's), and motion runs only when the system allows it. `NavLink` is `light`.
- The values of the look an app can change are `TOKENS` (`mantine/src/const.ts`), each through a CSS variable `--nano-<name>`, else its default: `tint` of the 404, `veil` of cards and dialogs (`100%`, solid; under it, glass), `shadow` of cards, `border`, `placeholder`, `heading-spacing`, `dialog-room`, `dialog-room-below`, and the least width of a table's column of each type (`column-text` 12rem, `column-email` 16rem, `column-number` 7rem, `column-date` 9rem, `column-select` and `column-switch` 8rem). Set them where the app sets its CSS variables, as its `cssVariablesResolver`. The size of each title comes from `HEADINGS` (page `2`, modal, drawer and brand `3`, column and notification `5`); the modal's transition and overlay are props, changed with the app's theme (`Modal.defaultProps`).
- Icons and manifest come from Next: `app/icon.png`, `app/apple-icon.png`, `app/manifest.ts`.

## createShell

The layout of the pages with a session: a header with the logo, the title and the user's menu, and a navbar with the app's links.

```tsx
// src/app/(private)/layout.tsx
export default createShell({
  title: 'finance',
  logo: '/icon.png',
  links: [
    { href: '/', label: 'nano.page.', icon: <IconHome /> },
    { href: '/accounts', label: 'accounts.title', icon: <IconCash /> },
  ],
  items: { theme: false },
});
```

| Option  | Description                                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `title` | The app's name.                                                                                                                     |
| `logo`  | Path of its image; the initials of `title` without one.                                                                             |
| `links` | The app's links, `{ href, label, icon, roles }` in order, or groups `{ label, icon, roles, links }`. `label` is a key of the texts. |
| `items` | The framework's items of the user's menu, each on or off (below).                                                                   |
| `login` | Where it goes without a session and after signing out, `/login` by default.                                                         |

| Item     | Default | Shows                                                       |
| -------- | ------- | ----------------------------------------------------------- |
| `user`   | on      | The user of the session: photo or initials, name and email. |
| `theme`  | on      | The switch of the color scheme.                             |
| `logout` | on      | The sign-out.                                               |

- A header across the top shows the button that collapses the navbar on a desktop, or opens it on a phone, the logo and the title, and at its right the user's avatar, which opens a menu with the framework's items; the navbar sits under it, flush and apart by a line, and the page goes on the ground with its title above it: the text of `nano.page` and its path with dots (`/admin/users` → `nano.page.admin.users`, `/` → `nano.page.`), or of the closest page above it when it has none, as a detail (`/admin/users/<id>` → `nano.page.admin.users`).
- The shell is as high as the screen: a view that fills its height (`DataTable`) scrolls inside itself; a longer page scrolls the window.
- A group is a label over its links, always shown; on the rail its label fades out.
- A link or a group with `roles` shows only to a user whose `role` (Better Auth's admin plugin) is one of them, at any level. It only hides the link: the page asks the same `roles` with `createPage`.
- It asks the session with `createPage`. Each page keeps its own `createPage`: Next does not render a layout again on navigation.
- The navbar is open by default on a desktop, and its button collapses it to a rail of icons, each with its label as a tooltip. On a phone it is hidden: its button opens it as a menu, and following a link closes it.
- Its state is the flags of `NavController`: the menu of a phone open at `/nav/isToggled` of `app`, the navbar of a desktop collapsed at `/nav/isCollapsed`.
- Texts: `nano.shell.theme`, `nano.shell.logout`, `nano.shell.menu`, and `nano.admin.title` for the admin group. The core texts have the titles `nano.page.` (`/`) and `nano.page.admin.users`; the app adds those of its pages, and its texts go over the core's.

## Components

| Component   | Controller           | Props                                                                 |
| ----------- | -------------------- | --------------------------------------------------------------------- |
| `Input`     | `FieldController`    | `form`, `field` (`label`, `type`)                                     |
| `Password`  | `FieldController`    | `form`, `field` (`label`)                                             |
| `Numeric`   | `FieldController`    | `form`, `field` (`label`)                                             |
| `Select`    | `OptionsController`  | `form`, `field` (`label`, `options`)                                  |
| `Switch`    | `FieldController`    | `form`, `field` (`label`)                                             |
| `Calendar`  | `FieldController`    | `form`, `field` (`label`)                                             |
| `Form`      | `FormController`     | `name`, `fields`, `onSubmit`, `children`                              |
| `Dialog`    | none                 | `opened`, `onClose`, `title`, `cancel`, `submit`, `start`, `children` |
| `Panel`     | none                 | `opened`, `onClose`, `title`, `cancel`, `submit`, `start`, `children` |
| `Toasts`    | `MessageController`  | Props of Mantine's `Notifications`                                    |
| `Progress`  | `ProgressController` | Props of Mantine's `NavigationProgress`                               |
| `DataTable` | `TableController`    | `path`, `columns` (`FormField[]`, optional)                           |

- Each field shows its placeholder (`placeholder()` of `FieldController`), and `Switch` none.
- `Form` shows each field by its `type`: `password` with `Password`, `number` with `Numeric` (`NumberInput`), `select` with `Select`, `switch` with `Switch`, `date` with `Calendar` (`DatePickerInput` of `@mantine/dates`, it keeps `YYYY-MM-DD`, or the start of that day in ISO when the column has a time), every other one with `Input`; then its `children` (the buttons). Its `id` is its `name`: a button outside it sends it with `form={name}`.
- A date shows short, as its language writes it (`15/12/2026` in `es`), in the language of the user's locale, else of the layout's `lang` (`es` of `es-AR`): `en` and `es`.
- `DataTable` is a card: above, in a bar, the action to create; under it a column per field of `columns` (`label`, `display`), each over the column of the table of its name, but those `hidden`, or per column of the table without it, and a row per item of `path`, read by pages of 50 when it mounts: scrolling near the end of its rows reads the next page, until one comes short. Without items, with or without filters, it shows, under its header and in all the space left, an icon and `nano.table.empty`; when the backend denies their read (403), `nano.table.forbidden` in the same place, and when the read of the rows or of the columns fails otherwise, `nano.table.error`, both with the refresh ready to try again and the create disabled; rows already read stay over a failure, not over a 403. Above it, `nano.table.create` opens the form of a new row in a side panel (`Panel`), once its columns and their options are read; beside it, an icon with the tooltip `nano.table.refresh` reads again its rows and the options of its columns (`refresh()`), loading while a request of the table is out (`isBusy`), with its rows on screen; beside it, an icon with the tooltip `nano.table.columns` opens a check per column, which shows or hides it (`show()`), the `hidden` ones unchecked until the user checks them, back to the default on a reload; a click on a row, or Enter on it, opens its form in the same panel, whose menu (a button `light` of the accent, `nano.table.actions`, with a chevron) holds, last and red, `nano.table.delete`, which deletes it after a confirmation, and before it the actions on the row the access grants (`actions()`): each says `nano.action.<name>` and runs after a confirmation that says `nano.action.<name>.confirm`; an app adds one with a route `POST <path>/<name>` and these texts. An action whose answer brings a `url`, as an invitation, then shows it in a dialog to copy it (`nano.invite.*`: `link`, `expires`, `copy`, `copied`; `nano.table.close`). The core texts have `ban`, `unban`, `invite`, `reinvite` and `uninvite`. The form shows the same fields as the columns, but those with `form: false`, validated as they are typed and on submit; its submit says `nano.table.create` for a new row and `nano.table.save` for one that exists. A click on the header of a column opens a popover to sort by it (`nano.table.sortAsc`, `sortDesc`) and to filter by it as its type says: checks of its choices for a select or a switch, filtering as they change; two numbers (`from`, `to`) applied on Enter or `nano.table.apply`; a calendar of a range of days; or a search (`nano.table.search`) applied on Enter. A sort, a search, a range of numbers applied or a range of days complete closes the popover; checks leave it open, and a click outside or Esc closes it. Each filter shows as a chip (`Pill`, in the accent's light color as the active link) at the left of the bar above (`label: value`), whose × stops it, and with two or more a subtle button after them (`nano.table.clearFilters`) stops them all (`clearFilters()`); the header shows an arrow while it sorts and a funnel while it filters, and says the direction to assistive tech (`aria-sort`). Each column is at least the width of its field's type (tokens `column-text`, `column-email`, `column-number`, `column-date`, `column-select`, `column-switch`; text's for any other type), or its `width`, sharing the width left; a cell is on one line, cut when it does not fit and whole on hover, and an amount under zero is red (`tone()`); each cell is its value as the `Formatter` writes it (`cell()`), `-` when it has none, and the `label` of its item for a field with `options` (a user by its id, its `name` or the key `options.label` says), read with the row for a field with `relation`, a column of `type: 'number'` at the right, header included, so its digits line up. The chips wrap at the left of the bar and the buttons stay at its right. Its header shows as soon as its columns are known; while its rows are still to come, `Skeleton` fills the space under it. Save and delete show their loading only while their write is out (`isSaving`). It shows create, save and delete only when the page's access grants them (`allowed`). Texts: `nano.table.*`: `empty`, `forbidden`, `create`, `refresh`, `columns`, `sortAsc`, `sortDesc`, `search`, `from`, `to`, `apply`, `clearFilters`, `true`, `false`, `edit`, `delete`, `save`, `cancel`, `confirm`. A column without a `label` shows `nano.label.<name>`: the core texts have `id`, `name`, `email`, `emailVerified`, `image`, `role`, `userId`, `banned`, `banReason`, `banExpires`, `title`, `description`, `createdAt` and `updatedAt`; define the others in the app's texts, or give the column its `label`. A fixed value of a select or an enum, in its cell, its checks and its chip, shows as it comes; the app translates it with `nano.option.<name>.<value>` in its texts. It fills the height of its parent and scrolls inside it, also sideways when the screen is narrower than its content, without showing the bars.
- `Dialog` is the modal of nano-app: `title`; its content as `children` with `xl` room above and half more below; and under a line `start` (an action apart, at the left), a cancel button with the text `cancel` and `submit`; the cancel and the overlay close it with `onClose`.
- `Panel` is the side panel of nano-app, for a form: `title`; its content as `children`, which scrolls; and under a line pinned to the bottom `start` (an action apart, at the left), a cancel button with the text `cancel` and `submit`; the cancel, the close button, Escape and the overlay close it with `onClose`.
- `Progress` shows a thin bar of the primary color at the top of the screen while a request of any api store is out (a page that loads its data, a create, a delete), and from a click on a link of the app to another path until that page arrives. `createLayout` mounts it.
- `Toasts` shows every new message of an api store in the color of its `type` (`success` green, `error` red, `info` blue, `warning` yellow), once while the same one is on screen. `createLayout` mounts it.

## createLoginPage

```tsx
// src/app/login/page.tsx
export default createLoginPage({ providers: ['google'] });
```

| Option         | Default        | Description                                                |
| -------------- | -------------- | ---------------------------------------------------------- |
| `home`         | `/`            | Where it goes after signing in, or at once with a session. |
| `providers`    | `[]`           | A button per social provider of Better Auth.               |
| `fields`       | `LOGIN_FIELDS` | Fields of the sign-in: email and password.                 |
| `signUpFields` | `fields`       | Fields of the sign-up.                                     |
| `signUp`       | `true`         | `false` hides the link to sign up.                         |

- A page with its own `fields` starts with `'use client'`: a zod schema cannot go from a server component.
- Its form clears when its mode changes: nothing typed stays after a submit or a link.
- "Forgot your password?" under the sign-in asks a reset link for an email; the link comes back to the login, which reads its `?token=` on the server and asks the new password from the first render. The backend mails it with `sendResetPassword`.
- The link of an invitation (`?invitation=`) asks the name before the fields of the sign-up, with its email, and shows the `providers`, also with `signUp: false`. See [First admin and invitations](/guides/users-and-invitations).
- State: `/form/login` and `/auth/mode` of `app`.
- Texts: `nano.login.*`: `title`, `subtitle`, `divider`, `noAccount`, `haveAccount`, `email`, `password`, `submit`, `register`, `google`, `forgot`, `forgotSubtitle`, `resetSubtitle`, `remembered`, `sendLink`, `changePassword`, `newPassword`, `resetSent`, `passwordChanged`, `acceptSubtitle`; and `nano.form.invalidEmail` and `nano.form.required`, the messages of its fields, for any form.

## createNotFoundPage

```tsx
// src/app/not-found.tsx
export default createNotFoundPage({});
```

| Option | Default | Description             |
| ------ | ------- | ----------------------- |
| `home` | `/`     | Where its button leads. |

Texts: `nano.notFound.title`, `nano.notFound.description`, `nano.notFound.home`.
