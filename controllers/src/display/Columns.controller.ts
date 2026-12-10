import ApiController from '../utils/ApiController';
import { FIELDS_QUERY, MODEL_TYPES } from './const';
import type { ApiResponse, ModelField } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { Field, FormField } from '../types/field';

/** The columns of a backend path: the prop `columns`, or else its model's fields, read when its view mounts */
export default class ColumnsController extends ApiController {
  /** Sends at once the requests of its view */
  public onMount(): Promise<ApiResponse[]> {
    return Promise.all(this.requests());
  }

  /** Whether its columns have not answered yet when the view gives none, or else the options of a column with a path */
  public isLoading(): boolean {
    const { path, columns } = this.props;
    if (!columns) return !this.api.get(path, FIELDS_QUERY);
    return this.paths(columns).some(sPath => !this.api.get(sPath));
  }

  /** Whether the user may do an action (`create`) on its path, as the page's access says */
  public allowed(sAction: string): boolean {
    return this.can(this.props.path, sAction);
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

  /** The requests its view sends when it mounts: its columns when the view gives none, or else the options of its columns not read yet */
  protected requests(): Promise<ApiResponse>[] {
    const { path, columns } = this.props;
    return columns ? this.options(columns) : [this.QUERY(path, FIELDS_QUERY)];
  }

  /** The request of the options of each column with a path, unless its list is already read */
  private options(aColumns: FormField[]): Promise<ApiResponse>[] {
    const aPaths = this.paths(aColumns).filter(sPath => !this.api.get(sPath));
    return aPaths.map(sPath => this.QUERY(sPath, {}));
  }

  /** The path of the options of each column with one */
  private paths(aColumns: FormField[]): string[] {
    return aColumns.flatMap(oField => oField.options?.path ?? []);
  }
}
