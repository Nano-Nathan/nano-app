import { z } from 'zod';
import type { FieldType, Filter, NanoObject } from '@nano-app/core';

/** Operators of crud's filter that compare, with the same name in Better Auth's adapter */
export const COMPARE = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in'] as const;

/** A value a filter compares */
const VALUE = z.union([z.string(), z.number(), z.boolean()]);

/** Operators of a field's filter: those that compare, and ilike as `%x%` */
const OPERATORS = z
  .strictObject({
    eq: VALUE,
    ne: VALUE,
    gt: VALUE,
    gte: VALUE,
    lt: VALUE,
    lte: VALUE,
    in: z.union([z.array(z.string()), z.array(z.number())]),
    ilike: z.string().regex(/^%.*%$/),
  })
  .partial();

/** Filter of a field: a value it equals, or its operators */
export const FILTER: z.ZodType<Filter> = z.union([VALUE, OPERATORS]);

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
