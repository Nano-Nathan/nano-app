import { rem } from '@mantine/core';
import { token } from '../../const';

/** The primary color of the accents: the filled one on light, its shade 4 on dark, where the filled one is too dark to see */
export const ACCENT =
  'light-dark(var(--mantine-primary-color-filled), var(--mantine-primary-color-4))';

/** The text color faded to a part of itself: a neutral tint that follows the scheme */
export function shade(sPart: string): string {
  return `color-mix(in srgb, var(--mantine-color-text) ${sPart}, transparent)`;
}

/** Color of the borders and lines: a neutral tint of the text */
export const BORDER = shade(token('border'));

/** A line of the border's color */
export const LINE = `${rem(1)} solid ${BORDER}`;

/** Color of the ground of the app: a neutral gray under the cards, a step under the body */
export const GROUND_COLOR = 'light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-8))';

/** The veil of a card over the ground: the body at the token's strength, solid at 100% */
export const VEIL = `color-mix(in srgb, var(--mantine-color-body) ${token('veil')}, transparent)`;

/** A card: the body over the ground, glass when the veil is under 100%, with a neutral border and a soft shadow */
export const GLASS = {
  root: {
    '--paper-border-color': BORDER,
    background: VEIL,
    boxShadow: token('shadow'),
    backdropFilter: 'blur(var(--mantine-spacing-md))',
  },
};

/** Ground of the app, fixed to the screen */
export const GROUND = {
  background: GROUND_COLOR,
  backgroundAttachment: 'fixed',
};

/** Colors Mantine leaves under the contrast of WCAG (4.5:1): dimmed texts, and red buttons on light */
export const CONTRAST = {
  '--mantine-color-dimmed': 'light-dark(var(--mantine-color-gray-7), var(--mantine-color-dark-1))',
  '--mantine-color-red-filled': 'var(--mantine-color-red-8)',
  '--mantine-color-red-filled-hover': 'var(--mantine-color-red-9)',
};

/** How a modal comes and goes: a fade, as a transform (that of pop) would undo the fixed ground of its content */
export const MODAL_TRANSITION = { transition: 'fade', duration: 180 };

/** The overlay of a modal: light, so the page shows, and blurred */
export const MODAL_OVERLAY = { backgroundOpacity: 0.25, blur: 'var(--mantine-spacing-xs)' };
