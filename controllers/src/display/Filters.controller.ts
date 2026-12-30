import ColumnsController from './Columns.controller';
import { FIELD_TYPES } from '../const';
import items from '../utils/items';
import type { ApiResponse, Direction, QueryParams } from '@nano-app/core/types/api';
import type { Choice, FilterType, FormField, Range } from '../types/field';

/** The sort and the filters of the rows of a backend path, kept in its state; a subclass reads the rows */
export default abstract class FiltersController extends ColumnsController {
  /** Sorts the rows by a field, or stops when it is already sorted that way, and closes its menu; then reads them */
  public sort(sField: string, sDirection: Direction): Promise<ApiResponse[]> {
    const isSorted = this.sorted(sField) === sDirection;
    this.set('/sort', isSorted ? undefined : { field: sField, direction: sDirection });
    this.closeMenu();
    return this.restart();
  }

  /** The direction of the sort of a field; none when the rows are not sorted by it */
  public sorted(sField: string): Direction | undefined {
    const oSort = this.get('/sort');
    return oSort?.field === sField ? oSort.direction : undefined;
  }

  /** Filters the rows by a field's value, or stops filtering them by it without one; then reads them */
  public filter(sField: string, oValue: unknown): Promise<ApiResponse[]> {
    this.set(`/filters/${sField}`, oValue);
    return this.restart();
  }

  /** Stops every filter of the rows, then reads them */
  public clearFilters(): Promise<ApiResponse[]> {
    this.set('/filters', undefined);
    return this.restart();
  }

  /** The value a field filters the rows by; none without its filter */
  public filtered(sField: string): unknown {
    return this.get(`/filters/${sField}`);
  }

  /** The fields that filter the rows */
  public filters(): FormField[] {
    return this.fields().filter(({ name }) => this.filtered(name) !== undefined);
  }

  /** How a field's column filters: by its choices, between two numbers or days, or by a text */
  public filterType(oField: FormField): FilterType {
    return FIELD_TYPES[oField.type ?? 'text']?.filter ?? 'search';
  }

  /** The choices of a field to filter by: yes and no for a switch, else its options */
  public choices(oField: FormField): Choice[] {
    if (oField.type !== 'switch') return items(oField, this.api, this);
    return [true, false].map(isValue => ({
      value: isValue,
      label: this.text(`nano.table.${isValue}`),
    }));
  }

  /** The text of each choice a field filters the rows by */
  public checked(sField: string): string[] {
    const aValues = (this.filtered(sField) ?? []) as unknown[];
    return aValues.map(String);
  }

  /** Filters the rows by the choices of a field marked, given by their text; none marked stops it */
  public check(oField: FormField, aTexts: string[]): Promise<ApiResponse[]> {
    const aChoices = this.choices(oField).filter(({ value }) => aTexts.includes(String(value)));
    const aValues = aChoices.map(({ value }) => value);
    return this.filter(oField.name, aValues.length > 0 ? aValues : undefined);
  }

  /** Filters the rows by a field between two bounds, either open, and closes its menu; both open stops it */
  public range(oField: FormField, aBounds: unknown[]): Promise<ApiResponse[]> {
    // Each bound as its type keeps it; an empty one is open
    const fnParse = FIELD_TYPES[oField.type ?? 'text']?.parse ?? ((oValue: unknown) => oValue);
    const [from, to] = aBounds.map(oBound =>
      oBound === '' || oBound === null ? undefined : fnParse(oBound),
    );
    const isOpen = from === undefined && to === undefined;
    this.closeMenu();
    return this.filter(oField.name, isOpen ? undefined : { from, to });
  }

  /** Filters the rows by a text of a field and closes its menu; an empty one stops it */
  public search(sField: string, sText: string): Promise<ApiResponse[]> {
    this.closeMenu();
    return this.filter(sField, sText || undefined);
  }

  /** Each filter as a view shows it: its field's name, its label and the text of its value */
  public chips(): { name: string; label: string; text: string }[] {
    return this.filters().map(oField => ({
      name: oField.name,
      label: this.text(oField.label ?? oField.name),
      text: this.chip(oField),
    }));
  }

  /** The text of a filter: the labels of its choices, its text, or its bounds */
  private chip(oField: FormField): string {
    const sType = this.filterType(oField);
    // The labels of the choices marked
    if (sType === 'checks') {
      const aChecked = this.checked(oField.name);
      const aChoices = this.choices(oField).filter(({ value }) => aChecked.includes(String(value)));
      return aChoices.map(({ label }) => label).join(', ');
    }
    if (sType === 'search') return String(this.filtered(oField.name));
    // Both bounds as its cells write them, an open one as an ellipsis
    const { from, to } = this.filtered(oField.name) as Range;
    const [sFrom, sTo] = [from, to].map(oBound =>
      oBound === undefined ? '…' : this.cell({ [oField.name]: oBound }, oField),
    );
    return `${sFrom} – ${sTo}`;
  }

  /** crud's where and orderBy of its filters and its sort */
  protected conditions(): QueryParams {
    const oSort = this.get('/sort');
    const aWhere = this.filters().map(oField => [
      oField.name,
      (FIELD_TYPES[oField.type ?? 'text'] ?? FIELD_TYPES.text).where(
        this.filtered(oField.name),
        oField,
      ),
    ]);
    return {
      ...(aWhere.length > 0 && { where: Object.fromEntries(aWhere) }),
      orderBy: oSort && { [oSort.field]: oSort.direction },
    };
  }

  /** Goes back to its first rows and reads them */
  protected abstract restart(): Promise<ApiResponse[]>;
}
