import FieldController from './Field.controller';
import type { ApiStore } from '@nano-app/frontend';
import type { ApiResponse } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { FieldOptions } from '../types/field';

/** A field that chooses among options: fixed values or the list of a path of its api store */
export default class OptionsController extends FieldController {
  /** Api store of its options: `api` by default, another one from a subclass (`protected api = this.stores.admin;`) */
  protected api: ApiStore = this.stores.api;

  /** Reads the list of its options from the backend the first time a view mounts it, unless they are fixed */
  public onMount(): Promise<ApiResponse> | undefined {
    const { path } = this.source();
    if (!path || this.api.get(path)) return undefined;
    return this.api.QUERY(path, {});
  }

  /** The items of its options as a view shows them: the text of their value and their label */
  public options(): { value: string; label: string }[] {
    const { value, label } = this.source();
    return this.items().map(oItem => ({
      value: String(oItem[value]),
      label: String(oItem[label]),
    }));
  }

  /** Its own parse, else the value of the item whose value reads as the text given, of its own type */
  protected parse(oInput: unknown): unknown {
    const oValue = super.parse(oInput);
    if (this.field().parse || oValue === undefined) return oValue;
    const { value } = this.source();
    return this.items().find(oItem => String(oItem[value]) === oValue)?.[value];
  }

  /** The items of its options: its fixed values, each its value and its text, or the list the backend gave */
  private items(): NanoObject[] {
    const { path, values, value, label } = this.source();
    if (values) return values.map(sValue => ({ [value]: sValue, [label]: sValue }));
    return path ? (this.api.get(path)?.result?.values ?? []) : [];
  }

  /** Where its options come from: their path or fixed values, and the keys of an item's value and label */
  private source(): FieldOptions & { value: string; label: string } {
    const { value = 'id', label = 'name', ...oOptions } = this.field().options ?? {};
    return { ...oOptions, value, label };
  }
}
