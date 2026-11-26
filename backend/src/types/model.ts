import type { Request } from 'express';
import type { ZodType } from 'zod';
import type { Params } from './route';

/** What a request does to a model: its permission and the validation of its body */
export type ModelAction = 'read' | 'create' | 'update' | 'delete';

/** Validations of a model: a zod schema by action, each one optional */
export type ModelValidations = {
  /** Body of a `QUERY`, and `{}` for a `GET` */
  read?: ZodType;
  /** Body of a `POST` */
  create?: ZodType;
  /** Body of a `PUT` */
  update?: ZodType;
};

/** What a model's source gets of a request: the request and the params of its route */
export type ModelContext = { req: Request; params: Params };
