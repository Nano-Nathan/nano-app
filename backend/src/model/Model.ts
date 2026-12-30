import { NanoError } from '@nano-app/core';
import { ACTIONS } from '../const';
import { DEFAULT_LIMIT } from './const';
import type { Request } from 'express';
import type { ZodType } from 'zod';
import type { ApiResponse, Direction, ModelField, NanoObject } from '@nano-app/core';
import type { Handler, Params, RouteEntry } from '../types/route';
import type { ModelAction, ModelContext, ModelValidations } from '../types/model';

/** Records of a source with crud's contract on `{/:id}`: a list as `{ values }`, `fields` with their types, a permission per action */
export default abstract class Model {
  /** Validations of its bodies by action; a subclass sets those it takes */
  protected validations: ModelValidations = {};

  /** Order of a list whose query brings none; a subclass sets it */
  protected orderBy?: NanoObject<Direction>;

  /** Its fields, with their type */
  public abstract fields(oParams: Params): Promise<ModelField[]>;

  /** Its records a query asks for, the query already validated */
  public abstract list(oQuery: NanoObject, oContext: ModelContext): Promise<NanoObject[]>;

  /** The permissions of Better Auth an action asks */
  protected abstract permissions(sAction: ModelAction): NanoObject<string[]>;

  /** Runs once, when its route mounts; nothing by default */
  protected async init(_oParams: Params): Promise<void> {}

  /** The record of an id: the first of the list with that id */
  public async read(
    sId: string,
    oQuery: NanoObject,
    oContext: ModelContext,
  ): Promise<NanoObject | undefined> {
    const [oRecord] = await this.list({ ...oQuery, where: { id: sId }, limit: 1 }, oContext);
    return oRecord;
  }

  /** Creates a record; 405 for a source that does not */
  public async create(_oBody: NanoObject, _oContext: ModelContext): Promise<NanoObject> {
    throw new NanoError('nano.error.methodNotAllowed', 405);
  }

  /** Updates the record of an id; 405 for a source that does not */
  public async update(
    _sId: string,
    _oBody: NanoObject,
    _oContext: ModelContext,
  ): Promise<NanoObject | undefined> {
    throw new NanoError('nano.error.methodNotAllowed', 405);
  }

  /** Deletes the record of an id and gives it; 405 for a source that does not */
  public async remove(_sId: string, _oContext: ModelContext): Promise<NanoObject | undefined> {
    throw new NanoError('nano.error.methodNotAllowed', 405);
  }

  /** The schema of an action's body: its validation, none by default */
  protected schema(sAction: ModelAction, _oParams: Params): ZodType | undefined {
    return this.validations[sAction as keyof ModelValidations];
  }

  /** Its route: each method asks the permission of its action, its body checked by its schema */
  public route(): RouteEntry {
    // A list with its fields when the query asks for them, or the record of the id
    const fnRead: Handler<NanoObject> = async (req, params) => {
      const { body, fields } = params.onBeforeResult;
      const { id } = req.params;
      if (id) return Model.found(await this.read(String(id), body, { req, params }));
      const oQuery = { limit: DEFAULT_LIMIT, orderBy: this.orderBy, ...body };
      const values = await this.list(oQuery, { req, params });
      return { result: { values, ...(fields && { fields: await this.fields(params) }) } };
    };

    return {
      expression: '{/:id}',
      callbacks: {
        onInit: oParams => this.init(oParams),
        onBefore: async (oReq, sMethod, oParams) => this.parse(oReq, sMethod, oParams),
      },
      GET: { handler: fnRead, permissions: this.permissions('read') },
      QUERY: { handler: fnRead, permissions: this.permissions('read') },
      POST: {
        handler: async (req, params) => ({
          result: await this.create(params.onBeforeResult.body, { req, params }),
        }),
        permissions: this.permissions('create'),
      },
      PUT: {
        handler: async (req, params) => {
          const oBody = params.onBeforeResult.body;
          return Model.found(await this.update(String(req.params.id), oBody, { req, params }));
        },
        permissions: this.permissions('update'),
      },
      DELETE: {
        handler: async (req, params) =>
          Model.found(await this.remove(String(req.params.id), { req, params })),
        permissions: this.permissions('delete'),
      },
    };
  }

  /** The body as the schema of its action gives it, a read's `fields` apart; 400 `nano.error.invalidBody` when it breaks it, 405 for a write without its id */
  private parse(oReq: Request, sMethod: string, oParams: Params): NanoObject {
    // An update and a delete are of one record
    const sAction = ACTIONS[sMethod];
    if (!oReq.params.id && ['update', 'delete'].includes(sAction))
      throw new NanoError('nano.error.methodNotAllowed', 405);

    // A read asks for the fields apart from its query
    const { fields, ...oQuery } = oReq.body ?? {};
    const oInput =
      sAction === 'read'
        ? { body: oQuery, fields: fields === true }
        : { body: oReq.body ?? {}, fields: false };

    // Without a schema, the body as it came
    const oSchema = this.schema(sAction, oParams);
    const oResult = oSchema?.safeParse(oInput.body) ?? {
      success: true as const,
      data: oInput.body,
    };
    if (!oResult.success) throw new NanoError('nano.error.invalidBody', 400);
    return { body: oResult.data, fields: oInput.fields };
  }

  /** The answer of a record: 404 without it */
  private static found(oRecord?: NanoObject): ApiResponse {
    if (!oRecord) throw new NanoError('nano.error.notFound', 404);
    return { result: oRecord };
  }
}
