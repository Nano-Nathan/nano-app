import { OPTION_LABEL } from '../const';
import type { ApiStore, Controller } from '@nano-app/frontend';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { Choice, FormField } from '../types/field';

/** The items of a field's options: its fixed values, each its value and the controller's text of `nano.option.<name>.<value>`, else the value, or the list its path read */
export default function items(
  oField: FormField,
  oApi: ApiStore,
  oController: Controller,
): Choice[] {
  const { name, options = {} } = oField;
  const { path, values, value = 'id', label = OPTION_LABEL } = options;
  // Fixed values take the text of their key
  if (values)
    return values.map(sValue => ({
      value: sValue,
      label: oController.text(`nano.option.${name}.${sValue}`, sValue),
    }));
  if (!path) return [];
  // The list its path read, none until it answers
  const aItems: NanoObject[] = oApi.get(path)?.result?.values ?? [];
  return aItems.map(oItem => ({ value: oItem[value], label: String(oItem[label]) }));
}
