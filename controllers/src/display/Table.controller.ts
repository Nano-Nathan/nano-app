import ApiController from '../utils/ApiController';
import { FIELD_TYPES } from '../const';
import { FIELDS_QUERY, MODEL_TYPES, OPEN_KEY } from './const';
import type { ApiResponse, Direction, ModelField, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { Field, FormField } from '../types/field';
import type { TableAction } from '../types/table';

/** The rows of a backend path, read when its view mounts, and their form to create, edit and delete them */
export default class TableController extends ApiController {
  /** Path of its state, from the path it reads (`/table/users`) */
  protected root = `/table${this.props.path}`;

  /** Reads the rows of the prop `path`, and its columns once when the view gives none */
  public onMount(): Promise<ApiResponse[]> {
    const { path, columns } = this.props;

    return Promise.all([this.read(), ...(columns ? [] : [this.QUERY(path, FIELDS_QUERY)])]);
  }

  /** The rows read with its filters and its sort: the values of the list */
  public rows(): NanoObject[] {
    return this.api.get(this.props.path, this.query())?.result?.values ?? [];
  }

  /** Whether its rows, or its columns when the view gives none, are still to come: a request is out, or one has not answered yet */
  public isLoading(): boolean {
    const { path, columns } = this.props;
    const oRows = this.api.get(path, this.query());
    const isRead = Boolean(oRows && (columns ?? this.api.get(path, FIELDS_QUERY)));
    return this.isBusy() || !isRead;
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

  /** Opens over a row its form, empty for a new one, or the confirmation of its deletion */
  public open(sAction: TableAction, oRow: NanoObject = {}): void {
    this.set('/action', sAction);
    this.set('/row', oRow);
    if (sAction === 'delete') return;
    // The form takes only the values of its fields, so a write sends nothing else
    const aValues = this.fields().map(({ name }) => [name, oRow[name]]);
    this.state.set(`/form${this.root}`, { values: Object.fromEntries(aValues) });
  }

  /** Opens the form of a row when the key pressed on it is the one that opens it */
  public press(sKey: string, oRow: NanoObject): void {
    if (sKey === OPEN_KEY) this.open('edit', oRow);
  }

  /** Whether the form or the confirmation of `action` is open */
  public opened(sAction: TableAction): boolean {
    return this.get('/action') === sAction;
  }

  /** The row last opened, `{}` for a new one; it stays after it closes, while its view fades out */
  public row(): NanoObject {
    return this.get('/row') ?? {};
  }

  /** Closes the form or the confirmation */
  public close(): void {
    this.set('/action', undefined);
  }

  /** Updates the row of the form or creates one, then reads the rows again */
  public async save(oValues: NanoObject): Promise<void> {
    const { path } = this.props;
    const { id } = this.row();
    const oResponse = await (id ? this.PUT(`${path}/${id}`, oValues) : this.POST(path, oValues));
    await this.reload(oResponse);
  }

  /** Deletes the row of the confirmation, then reads the rows again */
  public async remove(): Promise<void> {
    const { path } = this.props;
    await this.reload(await this.DELETE(`${path}/${this.row().id}`));
  }

  /** Closes the form and reads the rows again once a write succeeds */
  private async reload(oResponse: ApiResponse): Promise<void> {
    if (!oResponse.success) return;
    this.close();
    await this.read();
  }

  /** Reads the rows with its filters and its sort */
  private read(): Promise<ApiResponse> {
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
