/** Re-exported Express type: the consumer does not need @types/express */
export type { Request } from 'express';

/** HTTP contract */
export type {
  ApiPromise,
  ApiResponse,
  Direction,
  FieldType,
  ModelField,
  NanoObject,
} from '@nano-app/core';
export type { RouteEntry, HandlerParams } from './types/route';

/** What the creators return: a published plugin's types name them */
export type { PluginConfig, PluginOptions } from './types/plugin';
export type { PluginCallbacks } from './types/route';

/** Records of any source with crud's contract: a subclass fills its source */
export { default as Model } from './model/Model';
export type { ModelAction, ModelContext, ModelValidations } from './types/model';

/** Creators */
export * from './lib/creators';

/** Error of the framework, also for handlers: `throw new NanoError('nano.error.notFound', 404)` */
export { NanoError } from '@nano-app/core';
