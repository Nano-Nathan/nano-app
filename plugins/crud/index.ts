import { createPlugin } from '@nano-app/backend';
import DrizzleModel from './DrizzleModel';
import type { Direction, ModelValidations, NanoObject } from '@nano-app/backend';

/** Automatic CRUD: the tables of `models` of the app's database on `/<model>{/<id>}` */
export default createPlugin(
  (options?: {
    models: string[];
    validations?: NanoObject<ModelValidations>;
    orderBy?: NanoObject<NanoObject<Direction>>;
  }) => ({
    name: 'crud',
    // One route per table, by its name in the app's relations
    routes: Object.fromEntries(
      (options?.models ?? []).map(sModel => [
        `/${sModel}`,
        new DrizzleModel(
          sModel,
          options?.validations?.[sModel],
          options?.orderBy?.[sModel],
        ).route(),
      ]),
    ),
  }),
);
