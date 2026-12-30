import { z } from 'zod';
import type { FieldType, NanoObject } from '@nano-app/core';

/** Operators of crud's filter that compare, with the same name in Better Auth's adapter */
export const COMPARE = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in'] as const;

/** The value a filter compares by the type of its field; a text for the rest */
const VALUES: NanoObject<z.ZodType> = {
  number: z.number(),
  boolean: z.boolean(),
  date: z.string().refine(sDate => !Number.isNaN(Date.parse(sDate))),
};

/** Filter of a field of a type: a value it equals, or its operators; ilike as `%x%`, only of a text */
export function filter(sType: string): z.ZodType {
  const oValue = VALUES[sType] ?? z.string();
  const oOperators = {
    eq: oValue,
    ne: oValue,
    gt: oValue,
    gte: oValue,
    lt: oValue,
    lte: oValue,
    in: z.array(oValue),
    ...(sType in VALUES ? {} : { ilike: z.string().regex(/^%.*%$/) }),
  };
  return z.union([oValue, z.strictObject(oOperators).partial()]);
}

/** Direction of a sort */
export const DIRECTION = z.enum(['asc', 'desc']);

/** Type of a field of Better Auth's tables as a model gives it; a list of values is an enum, any other a json */
export const FIELD_TYPES: NanoObject<FieldType> = {
  string: 'string',
  number: 'number',
  boolean: 'boolean',
  date: 'date',
};

/** Permission of the admin plugin over its users for each action of a model */
export const USER_ACTIONS: NanoObject<string> = {
  read: 'list',
  create: 'create',
  update: 'update',
  delete: 'delete',
};

/** The body of an action on a user: its id */
export const ACTION_BODY = z.strictObject({ id: z.string() });

/** Each action on a user: the permission of its route, and whether it is of the invitations, only for the `adminRoles` */
export const USER_ROUTES: NanoObject<{ permissions: NanoObject<string[]>; isInvite?: boolean }> = {
  ban: { permissions: { user: ['ban'] } },
  unban: { permissions: { user: ['ban'] } },
  invite: { permissions: { user: ['create'] }, isInvite: true },
  reinvite: { permissions: { user: ['create'] }, isInvite: true },
  uninvite: { permissions: { user: ['create'] }, isInvite: true },
};
