import ApiController from '../utils/ApiController';
import items from '../utils/items';
import { OPTION_LABEL } from '../const';
import { FIELDS_QUERY, FILLED, MODEL_TYPES } from './const';
import type { ApiResponse, ModelField, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { FormField } from '../types/field';

/** The columns of a backend path: the prop `columns`, or else its model's fields, read when its view mounts */
export default class ColumnsController extends ApiController {
  /** Sends at once the requests of its view */
  public onMount(): Promise<ApiResponse[]> {
    return Promise.all(this.requests());
  }

  /** Whether its model's fields, or the options of a column with a path, have not answered yet */
  public isLoading(): boolean {
    const { path, columns = [] } = this.props;
    if (!this.api.get(path, FIELDS_QUERY)) return true;
    return this.paths(columns).some(sPath => !this.api.get(sPath));
  }

  /** Whether the user may do an action (`create`) on its path, as the page's access says */
  public allowed(sAction: string): boolean {
    return this.can(this.props.path, sAction);
  }

  /** Opens the menu of a column, or closes it when it is open */
  public toggleMenu(sField: string): void {
    this.set('/menu', this.menuOpened(sField) ? undefined : sField);
  }

  /** Closes the menu of a column */
  public closeMenu(): void {
    this.set('/menu', undefined);
  }

  /** Whether the menu of a column is open */
  public menuOpened(sField: string): boolean {
    return this.get('/menu') === sField;
  }

  /** Its columns, also the fields of its form: the model's fields with the form type of theirs, an enum a select of its values, each label `nano.label.<name>`; with `columns`, each of them over the model's field of its name */
  public fields(): FormField[] {
    const { path, columns } = this.props;
    const aFields: ModelField[] = this.api.get(path, FIELDS_QUERY)?.result?.fields ?? [];
    const aModel: FormField[] = aFields.map(({ name, type, options, day = false }) => ({
      name,
      ...(options ? { type: 'select', options: { values: options } } : { type: MODEL_TYPES[type] }),
      ...(type === 'date' && { day }),
      ...(FILLED.includes(name) && { form: false }),
    }));
    // Each column over the model's field of its name, labeled before the model answers
    return (columns ?? aModel).map((oColumn: FormField) => ({
      label: `nano.label.${oColumn.name}`,
      ...aModel.find(({ name }) => name === oColumn.name),
      ...oColumn,
    }));
  }

  /** The names of the columns it shows: those the user picked, else those not `hidden` */
  public shown(): string[] {
    const aDefault = this.fields().filter(({ hidden }) => !hidden);
    return this.get('/shown') ?? aDefault.map(({ name }) => name);
  }

  /** Shows only the columns of some names */
  public show(aNames: string[]): void {
    this.set('/shown', aNames);
  }

  /** The columns it shows, in their order */
  public visible(): FormField[] {
    const aNames = this.shown();
    return this.fields().filter(({ name }) => aNames.includes(name));
  }

  /** The text of a row's cell: the label of its related item read with the row, or of its item among the options (a user by its id), else its value through the formatter's method of its `display` or its type */
  public cell(oRow: NanoObject, oField: FormField): string {
    const { name, display, type = 'text', options, relation } = oField;
    // The label of the related item its row brings
    const sLabel = options?.label ?? OPTION_LABEL;
    if (relation) return this.formatter.format(oRow[relation]?.[sLabel], 'text', oRow);

    // The label of the item its value points to
    const oItem = items(oField, this.api, this).find(({ value }) => value === oRow[name]);
    if (oItem) return oItem.label;

    // Its value as the formatter writes it
    return this.formatter.format(oRow[name], display ?? type, oRow);
  }

  /** The tone of a row's cell, as the formatter gives it for its value by its `display` or its type */
  public tone(oRow: NanoObject, oField: FormField): string | undefined {
    const { name, display, type = 'text' } = oField;
    return this.formatter.tone(oRow[name], display ?? type);
  }

  /** Drizzle's `with` of the related items its columns show, the label of each; none without a relation */
  protected relations(): Pick<QueryParams, 'with'> {
    const aWith = this.fields().flatMap(({ relation, options }) => {
      if (!relation) return [];
      const oColumns = { [options?.label ?? OPTION_LABEL]: true };
      return [[relation, { columns: oColumns }]];
    });
    return aWith.length > 0 ? { with: Object.fromEntries(aWith) } : {};
  }

  /** The requests its view sends when it mounts: its model's fields and the options of its columns not read yet */
  protected requests(): Promise<ApiResponse>[] {
    const { path, columns = [] } = this.props;
    const aPaths = this.paths(columns).filter(sPath => !this.api.get(sPath));
    return [this.QUERY(path, FIELDS_QUERY), ...this.options(aPaths)];
  }

  /** The request of the options of each path */
  protected options(aPaths: string[]): Promise<ApiResponse>[] {
    return aPaths.map(sPath => this.QUERY(sPath, {}));
  }

  /** The path of the options of each column with one */
  protected paths(aColumns: FormField[]): string[] {
    return aColumns.flatMap(oField => oField.options?.path ?? []);
  }
}
