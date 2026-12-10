import { GROUND_COLOR, LINE } from '../components/const';

/** Sizes of the shell, as in Mantine's docs (AppShell): a number is rem scaled by the theme; the rail centers the box of a row (ThemeIcon `md`) behind the padding of the navbar and of the link */
export const SHELL_SIZES = {
  header: 56,
  navbar: 260,
  rail: 64,
};

/** Styles of AppShell: header and navbar on the ground of the app, apart from the page by a neutral line; the navbar animates its width */
export const SHELL_STYLES = {
  header: { background: GROUND_COLOR, borderBottom: LINE },
  navbar: {
    background: GROUND_COLOR,
    borderInlineEnd: LINE,
    transitionProperty: 'transform, width',
    overflow: 'hidden',
  },
};

/** Rounded corners of a link of the navbar */
export const SHELL_LINK = { borderRadius: 'var(--mantine-radius-md)' };

/** Label of a row of the navbar: a block, so its line height alone sets the height of its text */
export const SHELL_LABEL = { display: 'block' };

/** Fade of the texts of the navbar, with the transition of AppShell */
const SHELL_FADE = {
  transition:
    'opacity var(--app-shell-transition-duration) var(--app-shell-transition-timing-function)',
};

/** Texts of the navbar: shown while open, faded out while closed, as its width changes */
export const SHELL_TEXT = {
  open: SHELL_FADE,
  closed: { ...SHELL_FADE, opacity: 0 },
};

/** Items of the framework in the user's menu, all on */
export const SHELL_ITEMS = { user: true, theme: true, logout: true };

/** Space between the links of the navbar: half the theme's smallest spacing */
export const SHELL_GAP = 'calc(var(--mantine-spacing-xs) / 2)';
