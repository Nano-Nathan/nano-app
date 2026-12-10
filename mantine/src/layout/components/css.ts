import { rem } from '@mantine/core';
import { COLUMNS_VAR, NANO_CLASSES, token } from '../../const';
import { ACCENT, shade } from './const';

/** Selector of the tables of the theme */
const TABLE = `.${NANO_CLASSES.table}`;

/** Rules the theme's inline styles cannot hold. Tables: a grid whose header, body and rows share its columns (`subgrid`, each at the least width of its type, sharing what is left, a cell that does not fit in an ellipsis), so only the body scrolls, under the header; its rows split by Mantine's lines, with its neutral hover, and the accent's outline on focus. Links of the navbar: a hover a step darker than the ground. Inputs on light: a border and a placeholder that reach the contrast of WCAG (3:1 and 4.5:1); dark, focus and error keep Mantine's */
export const NANO_CSS = [
  // The table: a column per field, the header above the body, and the body as high as the space left
  `${TABLE} { display: grid; grid-template-columns: var(${COLUMNS_VAR}); grid-template-rows: auto minmax(0, 1fr); min-height: 0; }`,
  `${TABLE} thead, ${TABLE} tbody, ${TABLE} tr { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }`,
  // The body scrolls without bars under the header
  `${TABLE} tbody { overflow-y: auto; scrollbar-width: none; align-content: start; }`,
  // A cell that does not fit its column ends in an ellipsis
  `${TABLE} td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`,
  // Rows open on a click; the focused one shows the accent's outline
  `${TABLE} tbody tr { cursor: pointer; }`,
  `${TABLE} tbody tr:focus-visible { outline: ${rem(2)} solid ${ACCENT}; outline-offset: calc(-1 * ${rem(2)}); }`,
  // Links of the navbar on hover: Mantine's light hover is the gray of the ground, a step darker shows it
  '.mantine-NavLink-root:not([data-active]):hover { background-color: light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6)); }',
  // Inputs on light
  '.mantine-Input-input:not(:focus):not([data-error]) { border-color: light-dark(var(--mantine-color-gray-6), var(--mantine-color-dark-4)); }',
  `.mantine-Input-input::placeholder { color: light-dark(${shade(token('placeholder'))}, var(--mantine-color-placeholder)); }`,
].join('\n');
