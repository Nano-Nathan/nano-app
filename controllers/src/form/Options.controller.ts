import FieldController from './Field.controller';
import items from '../utils/items';
import type { ApiStore } from '@nano-app/frontend';
import type { ApiResponse } from '@nano-app/core/types/api';
import type { Choice } from '../types/field';

/** A field that chooses among options: fixed values or the list of a path of its api store */
export default class OptionsController extends FieldController {
  /** Api store of its options: `api` by default, another one from a subclass (`protected api = this.stores.admin;`) */
  protected api: ApiStore = this.stores.api;

  /** Reads the list of its options from the backend the first time a view mounts it, unless they are fixed */
  public onMount(): Promise<ApiResponse> | undefined {
    const { path } = this.field().options ?? {};
    if (!path || this.api.get(path)) return undefined;
    return this.api.QUERY(path, {});
  }

  /** The items of its options as a view shows them: the text of their value and their label */
  public options(): { value: string; label: string }[] {
    return this.items().map(({ value, label }) => ({ value: String(value), label }));
  }

  /** Its own parse, else the value of the item whose value reads as the text given, of its own type */
  protected parse(oInput: unknown): unknown {
    const oValue = super.parse(oInput);
    if (this.field().parse || oValue === undefined) return oValue;
    return this.items().find(({ value }) => String(value) === oValue)?.value;
  }

  /** The items of its options */
  private items(): Choice[] {
    return items(this.field().options, this.api);
  }
}
