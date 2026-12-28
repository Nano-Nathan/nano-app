import { HEADING, heading, NANO_CLASSES, PRIMARY_TEXT } from '../../const';
import { BORDER, GLASS, GROUND, LINE, MODAL_OVERLAY, MODAL_TRANSITION, VEIL, shade } from './const';
import type { MantineTheme, MantineThemeOverride } from '@mantine/core';

/** Theme of nano-app under the app's: its look as `CLAUDE.md` sets it ("UX standards"); the values an app can change are the `TOKENS` of the package */
export const NANO_THEME: MantineThemeOverride = {
  respectReducedMotion: true,
  defaultRadius: 'md',
  // The hand over buttons, links and checks, as over the rows of a table
  cursorType: 'pointer',
  components: {
    Paper: { styles: GLASS },
    Card: { styles: GLASS },
    Modal: {
      defaultProps: {
        centered: true,
        withCloseButton: false,
        transitionProps: MODAL_TRANSITION,
        overlayProps: MODAL_OVERLAY,
      },
      styles: {
        // One solid card on the ground of the app under the veil of the glass cards, both fixed to the screen, so it shows the part behind it as strong as they do
        content: {
          ...GROUND,
          background: `linear-gradient(${VEIL}, ${VEIL}), ${GROUND.background}`,
          border: LINE,
        },
        header: { justifyContent: 'center', background: 'transparent', borderBottom: LINE },
        title: heading('modal'),
      },
    },
    Drawer: {
      defaultProps: { position: 'right', size: 'md', overlayProps: MODAL_OVERLAY },
      styles: {
        // A solid side card whose body fills its height, so a panel scrolls its content and keeps its actions at the bottom
        content: { display: 'flex', flexDirection: 'column', overflow: 'hidden', borderLeft: LINE },
        header: { borderBottom: LINE },
        body: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', paddingBottom: 0 },
        title: heading('drawer'),
      },
    },
    Notification: { styles: { title: heading('notification') } },
    Title: { styles: { root: HEADING } },
    Text: { defaultProps: { size: 'sm' } },
    Anchor: { defaultProps: { size: 'sm' } },
    Table: {
      classNames: { table: NANO_CLASSES.table },
      defaultProps: { highlightOnHover: true, verticalSpacing: 'xs', horizontalSpacing: 'md' },
      styles: {
        // Its header: small neutral labels on a neutral band, as a header of data and not a title
        th: { fontWeight: 500, color: 'var(--mantine-color-dimmed)', background: shade('4%') },
        td: { fontVariantNumeric: 'tabular-nums' },
      },
    },
    TableScrollContainer: {
      defaultProps: { type: 'native' },
      // Scrolls sideways only, without bars, at most as high as the space left; it and its inner box pass their height down to the table, whose body scrolls
      styles: {
        scrollContainer: {
          flex: '0 1 auto',
          minHeight: 0,
          scrollbarWidth: 'none',
          overflowY: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        },
        scrollContainerInner: { display: 'flex', flexDirection: 'column', minHeight: 0 },
      },
    },
    // Start-aligned dropdowns: centered ones flash past the screen on a phone and make it jump (mantine#9534)
    Combobox: { defaultProps: { position: 'bottom-start' } },
    // Fixed menus: an absolute one reopened at the screen's edge widens a phone's page and repositions in a loop (same cause as mantine#9534)
    Menu: { defaultProps: { floatingStrategy: 'fixed' } },
    Divider: { styles: { root: { '--divider-color': BORDER } } },
    Avatar: { defaultProps: (oTheme: MantineTheme) => ({ color: oTheme.primaryColor }) },
    NavLink: { defaultProps: { variant: 'light' } },
    // Chips in the accent's light color, as the active link: a state that is on
    Pill: {
      styles: {
        root: { backgroundColor: 'var(--mantine-primary-color-light)', color: PRIMARY_TEXT },
      },
    },
  },
};
