/** What a table opens over a row: its form or the confirmation of its deletion */
export type TableAction = 'edit' | 'delete';

/** What a list reads of the box its rows scroll in: an element gives it as it is */
export type ScrollBox = { scrollTop: number; scrollHeight: number; clientHeight: number };
