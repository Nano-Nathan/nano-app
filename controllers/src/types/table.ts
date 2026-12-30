/** What a table opens over a row: its form, the confirmation of its deletion or of an action, or the link an action gave */
export type TableAction = 'edit' | 'delete' | 'run' | 'link';

/** What a list reads of the box its rows scroll in: an element gives it as it is */
export type ScrollBox = { scrollTop: number; scrollHeight: number; clientHeight: number };
