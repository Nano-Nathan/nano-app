import type { NanoObject } from '@nano-app/core';
import type { ModelAction } from '../types/model';

/** Action of each method of a model: its permission and the validation of its body */
export const ACTIONS: NanoObject<ModelAction> = {
  GET: 'read',
  QUERY: 'read',
  POST: 'create',
  PUT: 'update',
  DELETE: 'delete',
};

/** Records a list answers when the request sends no `limit` */
export const DEFAULT_LIMIT = 100;
