---
version: alpha
name: nano-app
description: Look of @nano-app/mantine (Mantine 9.9 defaults under NANO_THEME). Neutral surfaces, one accent on what acts, md corners, WCAG AA. Source of truth for values is the code; this file mirrors it.
colors:
  primary: '#228be6'
  primary-dark: '#4dabf7'
  on-primary: '#ffffff'
  body: '#ffffff'
  body-dark: '#242424'
  ground: '#f8f9fa'
  ground-dark: '#1f1f1f'
  text: '#000000'
  text-dark: '#C9C9C9'
  dimmed: '#495057'
  dimmed-dark: '#b8b8b8'
  input-border: '#868e96'
  input-border-dark: '#424242'
  error: '#e03131'
  error-hover: '#c92a2a'
typography:
  h2:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji
    fontSize: 1.625rem
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: -0.02em
  h3:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji
    fontSize: 1.375rem
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: -0.02em
  h5:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji
    fontSize: 1rem
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: -0.02em
  body-sm:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji
    fontSize: 0.875rem
    lineHeight: 1.45
  table-header:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji
    fontSize: 0.875rem
    fontWeight: 500
rounded:
  xs: 0.125rem
  sm: 0.25rem
  md: 0.5rem
  lg: 1rem
  xl: 2rem
spacing:
  xs: 0.625rem
  sm: 0.75rem
  md: 1rem
  lg: 1.25rem
  xl: 2rem
  column-text: 12rem
  column-email: 16rem
  column-number: 7rem
  column-date: 9rem
  column-select: 8rem
  column-switch: 8rem
motion:
  modal:
    duration: 180ms
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.md}'
  button-danger:
    backgroundColor: '{colors.error}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.md}'
  button-danger-hover:
    backgroundColor: '{colors.error-hover}'
  card:
    backgroundColor: '{colors.body}'
    rounded: '{rounded.md}'
  modal:
    backgroundColor: '{colors.ground}'
    typography: '{typography.h3}'
    rounded: '{rounded.md}'
  drawer:
    typography: '{typography.h3}'
  table-header:
    textColor: '{colors.dimmed}'
    typography: '{typography.table-header}'
  input:
    rounded: '{rounded.md}'
---

## Overview

The standard look of a management app: calm neutral surfaces, one accent only on what acts, Mantine's components as they are. The values above mirror the code; when they differ, the code wins and this file is updated.

The look of `@nano-app/mantine` lives in its theme: `NANO_THEME` (`layout/components/theme.ts`), `NANO_CSS` (`css.ts`) and the colors, ground and modal values (`const.ts`) of `mantine/src/layout/components/`; views give no size, radius, weight or color of their own. Every value an app may change is a token of `TOKENS` (`mantine/src/const.ts`), read with `token(name)` as `var(--nano-<name>, default)`; every title takes the size of its kind from `HEADINGS` through `heading(kind)`. No value is written twice nor out of these.

An app overrides the look with its own Mantine theme (merged over `NANO_THEME`) or the CSS variables `--nano-<token>`.

## Colors

Two layers. Neutrals paint everything that is read: the ground (gray, a step under the body), cards (the body), borders and lines (a tint of the text), tables and texts (`--mantine-color-text`). The primary color only on what acts (buttons, icons, the active link as Mantine's `light`, focus); never on titles, labels, borders or fills. The light scheme's body is plain white.

Text 4.5:1, borders of controls 3:1, measured against the real background. On light, dimmed texts, red buttons, and the borders and placeholders of inputs are raised to reach it; on dark, Mantine's stay. A shade of the primary color on dark takes shade 4 (`light-dark()`), as Mantine's light color is almost white there.

- **Primary**: Mantine's `blue`, the default `primaryColor`: `blue.6` on light, `blue.4` on dark.
- **Ground**: `gray.0` on light, `dark.8` on dark, fixed to the screen.
- **Borders and lines**: the text color at the `border` token (15%), not a fixed hex.
- **Raised for contrast**: dimmed texts `gray.7` / `dark.1`; filled red `red.8`, its hover `red.9`; input borders on light `gray.6`; placeholders on light at the text color's 55%.
- **Notifications**: success `green`, error `red`, info `blue`, warning `yellow`.

## Typography

One scale for every component. Titles of any kind (page, modal, drawer, brand, notification) take the headings' font and weight and the size of their level: page `h2`; modal, drawer and brand `h3`; notification `h5`. Every other text is `sm`, the headers of a table's columns included (dimmed, weight 500). The app's fonts load in its root layout with `next/font` `variable`, given to `createLayout({ className })`; the theme reads the variables.

Without fonts of the app, Mantine's system stack. Titles take `heading-spacing` (-0.02em); numbers in table cells are tabular.

## Layout

Mantine spacing scale, breakpoints xs 36em, sm 48em, md 62em, lg 75em, xl 88em. Responsive by default with
Mantine layout components; grids are always 12 columns. No fixed px/rem in views. Dialog content has `xl` room
above and 1.5× `xl` below. Table columns have a minimum width per field type (`column-*` tokens).

## Elevation & Depth

Cards are solid (the body, `veil` at 100%) with a neutral border and a soft shadow that lifts them off the ground; an app makes them glass with `veil` under 100%. Nothing translucent goes over content that moves under it: a table's header sits outside its scroll instead of over its rows.

The overlay of a modal is at 25% with an `xs` blur.

## Shapes

`md` corners on everything, as the browser's window.

## Motion & Micro-interaction

Only in answer to an action (open, close, hover), and none when the system asks for reduced motion. Modals fade in 180ms. The pointer cursor goes on what is interactive, table rows included.

## Components

- **Shell**: the standard of management apps. A header across the top with the brand at the left and the user's avatar at the right, whose menu holds the user, the color scheme and the sign-out; under it, flush and apart by a line, the navbar, open by default on a desktop and collapsible to a rail of icons, a menu on a phone; groups are labels over their links. The page goes on the ground with its title above its cards.
- **Forms of an entity** (`Panel`): a `Drawer` at the right, its content scrolling and its actions pinned to the bottom under a line; at the left the menu of the row's actions (`light`, its text and a chevron), the deletion its last item, red with a trash, under a divider; then cancel and submit. An action on a row is a route `POST <path>/<name>` of `{ id }`: the table finds it in the access, and confirms it before it runs.
- **Dialogs** (`Dialog`, for a confirmation): one solid card on the app's ground under the same `VEIL`, both fixed to the screen, so it shows the part of the ground behind it as strong as the cards; title centered and apart by a line; content with `xl` room above and half more below; actions under a line. It fades in (a transform would undo the fixed ground) over a light overlay that blurs the page. Submit names its action (`Create`, `Save`), never `Confirm`.
- **Tables** (`DataTable`): in a card, the secondary controls to refresh and to pick its columns (small `subtle` icons with their tooltip, as high as the filters), a vertical divider and the main actions (create, at their standard size, with their text) in a bar above, at the right; a column `hidden` in its config is out until its check shows it, and the pick goes back to the default on a reload. A grid whose header, body and rows share columns with `subgrid` (widths from the type of each field, roles ARIA restored); only the body scrolls, under a header on a neutral band, without bars, filling the height left. Rows are flat, split by Mantine's lines (`withRowBorders`), with its neutral hover (`highlightOnHover`) and the accent's outline on focus; a click or Enter opens the row. A click on the header of a column opens a popover with its sort and its filter, by the type of its field; the header shows an arrow while it sorts (and its `aria-sort`) and a funnel while it filters, and each filter is a chip in the accent's light color, as the active link, at the left of the bar above, removed from its ×; with two or more, a subtle button after the chips removes them all. Each column is at least the width of its type's token (`column-<type>`), or its `width`, and they share what is left; a cell is on one line, cut when it does not fit and whole on hover, an amount under zero in red; a number's column aligns at the right, its digits tabular; a table wider than its card scrolls sideways. Chips wrap at the left of the bar, the buttons stay at its right.
- **States**: `Skeleton` while the data is still to come (`isLoading`), an empty state with an icon and one text that there is no data, with or without filters, in the same space, the same one with its own text when the user has no permission to read it or its read failed with nothing read before, field errors as the user types and on submit, a default placeholder per field type, `-` for a value that is missing or empty (the `Formatter`), and a thin progress bar (`Progress`) while a request is out or a page is on its way. No overlay spinner over the app.
- **Pill**: the primary's light background and text. **NavLink**: `light`. **Text** and **Anchor**: `sm`.
- **Dropdowns**: start-aligned (`bottom-start`), menus `fixed` (mantine#9534).

## Do's and Don'ts

- Do use Mantine props and theme tokens; read https://mantine.dev/llms.txt. Don't use Tailwind or shadcn.
- Do keep the primary for actions. Don't color titles, labels, borders or fills with it.
- Do show `Skeleton` while loading and a thin `Progress` for requests. Don't use overlay spinners.
- Do keep focus visible and targets ≥ 44px. Don't write a value outside the theme, `TOKENS` or `HEADINGS`.
