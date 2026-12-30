import { z } from 'zod';
import { NanoError } from '@nano-app/core';
import Model from '../../model/Model';
import { FIELD_TYPES, USER_ACTIONS } from './const';
import query, { schema } from './query';
import type UserActions from './actions';
import type { IncomingHttpHeaders } from 'node:http';
import type { ZodType } from 'zod';
import type { Auth as BetterAuthInstance, User } from 'better-auth';
import type { parseUserOutput } from 'better-auth/db';
import type { Direction, FieldType, ModelField, NanoObject } from '@nano-app/core';
import type { ModelAction, ModelContext } from '../../types/model';

/** The users of Better Auth: read from its adapter, written through its admin plugin */
export default class AuthUsers extends Model {
  private readonly oAuth: BetterAuthInstance<any>;
  private readonly fnHeaders: (oHeaders: IncomingHttpHeaders) => Headers;
  private readonly oActions: UserActions;
  /** Its context and its output of a user, once its route mounts */
  private oContext!: NanoObject;
  private fnOutput!: typeof parseUserOutput;

  /** The users of an instance, its admin plugin on, with the headers of each request, the actions on them and their default order */
  constructor(
    oAuth: BetterAuthInstance<any>,
    fnHeaders: (oHeaders: IncomingHttpHeaders) => Headers,
    oActions: UserActions,
    oOrderBy?: NanoObject<Direction>,
  ) {
    super();
    this.oAuth = oAuth;
    this.fnHeaders = fnHeaders;
    this.oActions = oActions;
    this.orderBy = oOrderBy;
  }

  /** Takes its database and how it answers a user; fails at startup on an order its list cannot take */
  protected async init(): Promise<void> {
    this.oContext = await this.oAuth.$context;
    this.fnOutput = (await import('better-auth/db')).parseUserOutput;

    // Its default order, checked as the one of a query
    if (this.schema('read')?.safeParse({ orderBy: this.orderBy }).success) return;
    throw new NanoError('auth: `orderBy.users` takes one field of the user, "asc" or "desc".');
  }

  /** The fields of its users a response shows, with their type; an enum's values as its options */
  public async fields(): Promise<ModelField[]> {
    const aFields = Object.entries<NanoObject>(this.oContext.tables.user.fields)
      .filter(([, oField]) => oField.returned !== false)
      .map(([name, { type }]) => {
        const isEnum = Array.isArray(type);
        const sType: FieldType = isEnum ? 'string' : (FIELD_TYPES[type] ?? 'json');
        return { name, type: sType, ...(isEnum && { options: type }) };
      });
    return [{ name: 'id', type: 'string' }, ...aFields];
  }

  /** The users a query asks for, as a response shows them, each with the `actions` that apply to it */
  public async list(oQuery: NanoObject, { params }: ModelContext): Promise<NanoObject[]> {
    const { internalAdapter, options } = this.oContext;
    const aUsers: User[] = await internalAdapter.listUsers(...query(oQuery));
    const aActions = await this.oActions.of(aUsers, params.session);
    return aUsers.map((oUser, iUser) => ({
      ...this.fnOutput(options, oUser),
      actions: aActions[iUser],
    }));
  }

  /** Creates a user through the admin plugin; without a name, its email is its name */
  public async create(oBody: NanoObject, { req }: ModelContext): Promise<NanoObject> {
    const body = { ...oBody, name: oBody.name || oBody.email };
    const { user } = await this.api().createUser({ body, headers: this.headers(req) });
    return user;
  }

  /** Updates a user through the admin plugin; nobody changes its own role, so an admin always remains */
  public async update(
    sId: string,
    oBody: NanoObject,
    { req, params }: ModelContext,
  ): Promise<NanoObject> {
    const { user } = params.session!;
    if (sId === user.id && 'role' in oBody && String(oBody.role) !== user.role)
      throw new NanoError('nano.auth.YOU_CANNOT_CHANGE_YOUR_ROLE', 400);
    const body = { userId: sId, data: oBody };
    return this.api().adminUpdateUser({ body, headers: this.headers(req) });
  }

  /** Deletes a user through the admin plugin and gives it; none when it does not exist */
  public async remove(sId: string, oContext: ModelContext): Promise<NanoObject | undefined> {
    const oUser = await this.read(sId, {}, oContext);
    if (!oUser) return undefined;
    await this.api().removeUser({ body: { userId: sId }, headers: this.headers(oContext.req) });
    return oUser;
  }

  /** A query of its fields, with the operators Better Auth has and one sort; a write without a blank name, an update without emptying a required field */
  protected schema(sAction: ModelAction): ZodType | undefined {
    const oFields: NanoObject = this.oContext.tables.user.fields;
    if (sAction === 'read') return schema({ id: { type: 'string' }, ...oFields });
    if (sAction === 'create') return z.looseObject({ name: z.string().trim().nullish() });
    return z
      .looseObject({ name: z.string().trim().min(1).optional() })
      .refine(oBody =>
        Object.keys(oBody).every(
          sName => oBody[sName] !== null || oFields[sName]?.required === false,
        ),
      );
  }

  /** The permission of the admin plugin over its users for each action */
  protected permissions(sAction: ModelAction): NanoObject<string[]> {
    return { user: [USER_ACTIONS[sAction]] };
  }

  /** Its admin plugin's endpoints, unknown to the type of the instance */
  private api(): NanoObject {
    return this.oAuth.api;
  }

  /** The headers of a request as Better Auth reads them, so the admin plugin asks its session */
  private headers(oReq: ModelContext['req']): Headers {
    return this.fnHeaders(oReq.headers);
  }
}
