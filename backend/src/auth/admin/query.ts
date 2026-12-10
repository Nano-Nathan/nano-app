import { z } from 'zod';
import { COMPARE, DIRECTION, FILTER } from './const';
import type { Where } from 'better-auth';
import type { Direction, Filter, NanoObject } from '@nano-app/core';

/** The arguments of `internalAdapter.listUsers`: limit, offset, sort and filters */
type ListArgs = [number?, number?, { field: string; direction: Direction }?, Where[]?];

/** Schema of a body of crud's `QUERY` that Better Auth's list can take: the fields of its table, one sort */
export function schema(aFields: [string, ...string[]]): z.ZodType {
  const oField = z.enum(aFields);
  return z.strictObject({
    where: z.partialRecord(oField, FILTER).optional(),
    orderBy: z
      .partialRecord(oField, DIRECTION)
      .refine(oOrder => Object.keys(oOrder).length <= 1)
      .optional(),
    limit: z.int().nonnegative().optional(),
    offset: z.int().nonnegative().optional(),
  });
}

/** Translates a query its `schema` validated to the arguments of Better Auth's list */
export default function query(oQuery: NanoObject): ListArgs {
  // The filters of every field, and its one sort when it has one
  const { where = {}, orderBy = {}, limit, offset } = oQuery;
  const aWhere = Object.entries(where).flatMap(([sField, oFilter]) =>
    filters(sField, oFilter as Filter | undefined),
  );
  const [oOrder] = Object.entries(orderBy);
  const oSort = oOrder && { field: oOrder[0], direction: oOrder[1] as Direction };
  return [limit, offset, oSort, aWhere];
}

/** The conditions of a field's filter in Better Auth's adapter: a plain value is its equality */
function filters(field: string, oFilter?: Filter): Where[] {
  // No filter, no condition; a plain value, its equality
  if (oFilter === undefined) return [];
  if (typeof oFilter !== 'object') return [{ field, value: oFilter }];
  const { ilike, ...oOperators } = oFilter;

  // Each operator that compares, with the same name in Better Auth
  const aCompare = COMPARE.flatMap((operator): Where[] => {
    const value = oOperators[operator];
    return value === undefined ? [] : [{ field, operator, value }];
  });

  // ilike '%x%' is Better Auth's contains, without case
  if (ilike === undefined) return aCompare;
  return [
    ...aCompare,
    { field, operator: 'contains', value: ilike.slice(1, -1), mode: 'insensitive' },
  ];
}
