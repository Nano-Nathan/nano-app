/** What a table opens over a row: its form, or the confirmation of its deletion or of an action */
export type TableAction = 'edit' | 'delete' | 'run';

/** What a list reads of the box its rows scroll in: an element gives it as it is */
export type ScrollBox = { scrollTop: number; scrollHeight: number; clientHeight: number };
