import { OPTION_LABEL } from '../const';
import type { ApiStore } from '@nano-app/frontend';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { Choice, FieldOptions } from '../types/field';

/** The items of a field's options: its fixed values, each its value and its text, or the list its path read */
export default function items(oOptions: FieldOptions = {}, oApi: ApiStore): Choice[] {
  const { path, values, value = 'id', label = OPTION_LABEL } = oOptions;
  // Fixed values are their own text
  if (values) return values.map(sValue => ({ value: sValue, label: sValue }));
  if (!path) return [];
  // The list its path read, none until it answers
  const aItems: NanoObject[] = oApi.get(path)?.result?.values ?? [];
  return aItems.map(oItem => ({ value: oItem[value], label: String(oItem[label]) }));
}
