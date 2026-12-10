import ColumnsController from './Columns.controller';
import { FIELD_TYPES } from '../const';
import items from '../utils/items';
import type { ApiResponse, Direction, QueryParams } from '@nano-app/core/types/api';
import type { Choice, FilterType, FormField } from '../types/field';

/** The sort and the filters of the rows of a backend path, kept in its state; a subclass reads the rows */
export default abstract class FiltersController extends ColumnsController {
  /** Sorts the rows by a field, or stops when it is already sorted that way; then reads them */
  public sort(sField: string, sDirection: Direction): Promise<ApiResponse[]> {
    const isSorted = this.sorted(sField) === sDirection;
    this.set('/sort', isSorted ? undefined : { field: sField, direction: sDirection });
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
    if (oField.type !== 'switch') return items(oField.options, this.api);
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

  /** Filters the rows by a field between two bounds, either open; both open stops it */
  public range(oField: FormField, aBounds: unknown[]): Promise<ApiResponse[]> {
    // Each bound as its type keeps it; an empty one is open
    const fnParse = FIELD_TYPES[oField.type ?? 'text']?.parse ?? ((oValue: unknown) => oValue);
    const [from, to] = aBounds.map(oBound =>
      oBound === '' || oBound === null ? undefined : fnParse(oBound),
    );
    const isOpen = from === undefined && to === undefined;
    return this.filter(oField.name, isOpen ? undefined : { from, to });
  }

  /** Filters the rows by a text of a field; an empty one stops it */
  public search(sField: string, sText: string): Promise<ApiResponse[]> {
    return this.filter(sField, sText || undefined);
  }

  /** crud's where and orderBy of its filters and its sort */
  protected conditions(): QueryParams {
    const oSort = this.get('/sort');
    const aWhere = this.filters().map(({ name, type = 'text' }) => [
      name,
      (FIELD_TYPES[type] ?? FIELD_TYPES.text).where(this.filtered(name)),
    ]);
    return {
      ...(aWhere.length > 0 && { where: Object.fromEntries(aWhere) }),
      orderBy: oSort && { [oSort.field]: oSort.direction },
    };
  }

  /** Goes back to its first rows and reads them */
  protected abstract restart(): Promise<ApiResponse[]>;
}
