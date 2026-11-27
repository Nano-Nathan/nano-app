import ApiController from '../utils/ApiController';
import { FIELD_TYPES } from '../const';
import { FIELDS_QUERY, MODEL_TYPES } from './const';
import type { ApiResponse, Direction, ModelField, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { Field, FormField } from '../types/field';

/** The rows of a backend path, read when its view mounts, sorted and filtered as its state says */
export default class ListController extends ApiController {
  /** Path of its state, from the path it reads (`/list/users`) */
  protected root = `/list${this.props.path}`;

  /** Reads the rows of the prop `path`, and its columns once when the view gives none */
  public onMount(): Promise<ApiResponse[]> {
    const { path, columns } = this.props;

    return Promise.all([this.read(), ...(columns ? [] : [this.QUERY(path, FIELDS_QUERY)])]);
  }

  /** The rows read with its filters and its sort: the values of the list */
  public rows(): NanoObject[] {
    return this.api.get(this.props.path, this.query())?.result?.values ?? [];
  }

  /** Whether its rows of the current query, or its columns when the view gives none, have not answered yet; a write does not count */
  public isLoading(): boolean {
    const { path, columns } = this.props;
    const oRows = this.api.get(path, this.query());
    return !(oRows && (columns ?? this.api.get(path, FIELDS_QUERY)));
  }

  /** Whether it has read its rows and there are none */
  public isEmpty(): boolean {
    return !this.isLoading() && !this.rows().length;
  }

  /** Its columns, from `columns` or the model's fields with the form type of theirs, an enum a select of its values, also the fields of its form; each label `nano.label.<name>` by default */
  public fields(): FormField[] {
    const aFields: ModelField[] = this.api.get(this.props.path, FIELDS_QUERY)?.result?.fields ?? [];
    return (
      this.props.columns ??
      aFields.map(({ name, type, options }) => ({
        name,
        label: `nano.label.${name}`,
        ...(options
          ? { type: 'select', options: { values: options } }
          : { type: MODEL_TYPES[type] }),
      }))
    );
  }

  /** The text of a row's cell: its field's value as `format` shows it */
  public cell(oRow: NanoObject, oField: Field): string {
    const { name, format = (oValue: unknown) => oValue ?? '' } = oField;
    return String(format(oRow[name]));
  }

  /** Sorts the rows by a field, or stops when it is already sorted that way; then reads them */
  public sort(sField: string, sDirection: Direction): Promise<ApiResponse> {
    const isSorted = this.sorted(sField) === sDirection;
    this.set('/sort', isSorted ? undefined : { field: sField, direction: sDirection });
    return this.read();
  }

  /** The direction of the sort of a field; none when the rows are not sorted by it */
  public sorted(sField: string): Direction | undefined {
    const oSort = this.get('/sort');
    return oSort?.field === sField ? oSort.direction : undefined;
  }

  /** Filters the rows by a field's value, or stops filtering them by it without one; then reads them */
  public filter(sField: string, oValue: unknown): Promise<ApiResponse> {
    this.set(`/filters/${sField}`, oValue);
    return this.read();
  }

  /** The value a field filters the rows by; none without its filter */
  public filtered(sField: string): unknown {
    return this.get(`/filters/${sField}`);
  }

  /** The fields that filter the rows */
  public filters(): FormField[] {
    return this.fields().filter(({ name }) => this.filtered(name) !== undefined);
  }

  /** Reads the rows with its filters and its sort */
  protected read(): Promise<ApiResponse> {
    return this.QUERY(this.props.path, this.query());
  }

  /** crud's query of its filters and its sort; `where` only with a filter, so without any it reads as any list of its path */
  protected query(): QueryParams {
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
}
