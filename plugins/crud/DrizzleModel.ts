import { eq, getTableColumns } from 'drizzle-orm';
import { Model, NanoError } from '@nano-app/backend';
import {
  DATE_KINDS,
  FIELD_TYPES,
  INVALID_DATA,
  REFERENCE_VIOLATIONS,
  SCHEMAS,
  UNIQUE_VIOLATION,
} from './const';
import type { Table } from 'drizzle-orm';
import type { ZodType } from 'zod';
import type {
  Direction,
  ModelAction,
  ModelContext,
  ModelField,
  ModelValidations,
  NanoObject,
} from '@nano-app/backend';

/** A table of the app's Drizzle client as a model: Drizzle's relational query reads it */
export default class DrizzleModel extends Model {
  private readonly sModel: string;

  /** The table of a name in the app's relations, with the app's validations and default order */
  constructor(
    sModel: string,
    oValidations: ModelValidations = {},
    oOrderBy?: NanoObject<Direction>,
  ) {
    super();
    this.sModel = sModel;
    this.validations = oValidations;
    this.orderBy = oOrderBy;
  }

  /** Fails at startup when the app's relations have no such model, or its table no column of its order */
  protected async init(oParams: NanoObject): Promise<void> {
    if (!oParams.relations?.[this.sModel])
      throw new NanoError(
        `crud: the model "${this.sModel}" is not in the relations of the app's database. Add its table to \`defineRelations\`.`,
      );

    // The columns of its default order
    const oColumns = getTableColumns(this.table(oParams));
    const sUnknown = Object.keys(this.orderBy ?? {}).find(sColumn => !oColumns[sColumn]);
    if (sUnknown)
      throw new NanoError(`crud: \`orderBy\` of "${this.sModel}" has no column "${sUnknown}".`);
  }

  /** Its columns with the type of their data; an enum's values as its options, a date without time marked `day` */
  public async fields(oParams: NanoObject): Promise<ModelField[]> {
    return Object.entries(getTableColumns(this.table(oParams))).map(([name, oColumn]) => {
      // The kind of its data, `string date` → `date`, and its values when it is an enum
      const [sBase, sKind] = oColumn.dataType.split(' ');
      const isDate = DATE_KINDS.includes(sKind);
      const type = isDate ? 'date' : (FIELD_TYPES[sBase] ?? 'string');
      return {
        name,
        type,
        ...(oColumn.enumValues && { options: oColumn.enumValues }),
        ...(oColumn.getSQLType() === 'date' && { day: true }),
      };
    });
  }

  /** Its records, with Drizzle's relational query; an order ends in the id, so its pages never overlap */
  public async list(oQuery: NanoObject, { params }: ModelContext): Promise<NanoObject[]> {
    // The columns it orders by and answers, of its table
    const { orderBy, columns } = oQuery;
    const oColumns = getTableColumns(this.table(params));
    if (Object.keys({ ...orderBy, ...columns }).some(sColumn => !oColumns[sColumn]))
      throw new NanoError('nano.error.invalidBody', 400);

    // The id last, unless the order has it or the table lacks it
    const { id } = oColumns;
    const oOrder = orderBy && id && { orderBy: { ...orderBy, id: orderBy.id ?? 'asc' } };
    return this.run(() => params.db.query[this.sModel].findMany({ ...oQuery, ...oOrder }));
  }

  /** Inserts a record */
  public async create(oBody: NanoObject, { params }: ModelContext): Promise<NanoObject> {
    const [oRecord] = await this.run<NanoObject[]>(() =>
      params.db.insert(this.table(params)).values(oBody).returning(),
    );
    return oRecord;
  }

  /** Updates the fields sent of the record of an id; 400 without one of its table */
  public async update(
    sId: string,
    oBody: NanoObject,
    { params }: ModelContext,
  ): Promise<NanoObject | undefined> {
    if (!Object.keys(oBody).length) throw new NanoError('nano.error.invalidBody', 400);
    const oTable = this.table(params);
    const { id } = getTableColumns(oTable);
    const [oRecord] = await this.run<NanoObject[]>(() =>
      params.db.update(oTable).set(oBody).where(eq(id, sId)).returning(),
    );
    return oRecord;
  }

  /** Deletes the record of an id; 409 `nano.error.inUse` when another one points to it */
  public async remove(sId: string, { params }: ModelContext): Promise<NanoObject | undefined> {
    const oTable = this.table(params);
    const { id } = getTableColumns(oTable);
    const [oRecord] = await this.run<NanoObject[]>(
      () => params.db.delete(oTable).where(eq(id, sId)).returning(),
      true,
    );
    return oRecord;
  }

  /** The app's validation of an action, else the schema of its table for a write */
  protected schema(sAction: ModelAction, oParams: NanoObject): ZodType | undefined {
    return super.schema(sAction, oParams) ?? SCHEMAS[sAction]?.(this.table(oParams));
  }

  /** Each action asks its own permission on its table */
  protected permissions(sAction: ModelAction): NanoObject<string[]> {
    return { [this.sModel]: [sAction] };
  }

  /** What a query answers; when what was asked fails in Postgres, 409 for a repeated value or a record in use, else 400 */
  private async run<T>(fnQuery: () => Promise<T>, isDelete = false): Promise<T> {
    try {
      return await fnQuery();
    } catch (oError: any) {
      const sCode = oError.cause?.code ?? '';
      if (sCode === UNIQUE_VIOLATION) throw new NanoError('nano.error.repeated', 409);
      if (isDelete && REFERENCE_VIOLATIONS.includes(sCode))
        throw new NanoError('nano.error.inUse', 409);
      throw INVALID_DATA.test(sCode) ? new NanoError('nano.error.invalidBody', 400) : oError;
    }
  }

  /** Its Drizzle table, from the app's relations */
  private table({ relations }: NanoObject): Table {
    return relations[this.sModel].table;
  }
}
