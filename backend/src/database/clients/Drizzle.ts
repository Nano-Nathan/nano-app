import { NanoError } from '@nano-app/core';
import DatabaseClient from './DatabaseClient';
import type { Pool } from 'pg';
import type { NanoObject } from '@nano-app/core';
import type { DatabaseConfig, DatabaseTable } from '../../types/database';

/** Drizzle client of the app or of a plugin: its tables, its client and its changes */
export default class Drizzle extends DatabaseClient<DatabaseConfig> {
  private oClient: any;

  /** The Postgres schema and name of each of its tables, from Drizzle's metadata */
  public async tables(): Promise<DatabaseTable[]> {
    // Drizzle is an optional dependency: imported only when a database is on
    const { is } = await import('drizzle-orm');
    const { getTableConfig, PgTable } = await import('drizzle-orm/pg-core');

    // Its tables, in public when they declare no schema
    return Object.values(this.oConfig.relations)
      .map(({ table }) => table)
      .filter(oTable => is(oTable, PgTable))
      .map(oTable => {
        const { name, schema = 'public' } = getTableConfig(oTable);
        return { schema, name };
      });
  }

  /** Creates its client on a pool */
  public async connect(oPool: Pool): Promise<any> {
    const { migrate, push, ...oDrizzleConfig } = this.oConfig;

    // Drizzle is an optional dependency: imported only when a database is on
    const { drizzle } = await import('drizzle-orm/node-postgres');

    // The client with Drizzle's options
    this.oClient = drizzle({ ...oDrizzleConfig, client: oPool });
    return this.oClient;
  }

  /** Applies the pending migrations of a folder, recorded in its own nano_* schema */
  public async migrate(sFolder: string): Promise<void> {
    // Drizzle's migrator: imported only when a database has migrations
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');

    // A plugin records them in its nano_* schema; the app, in Drizzle's default
    await migrate(this.oClient, {
      migrationsFolder: sFolder,
      migrationsSchema: this.sSchema,
    });
  }

  /** Pushes its tables to their Postgres schemas, failing when it would lose data */
  public async push(): Promise<void> {
    // Without tables there is nothing to push: drizzle-kit takes no schemas as every one, nano_auth too
    const aNames = (await this.tables()).map(({ schema }) => schema);
    if (!aNames.length) return;

    // drizzle-kit is an optional dependency: imported only when a push is on
    const { pushSchema } = await import('drizzle-kit/api-postgres');
    const { getColumns } = await import('drizzle-orm');
    const { isPgEnum, pgSchema } = await import('drizzle-orm/pg-core');

    // Its tables, and the enums of their columns once each
    const aTables = Object.values(this.oConfig.relations).map(({ table }) => table);
    const oEnums = new Set(
      aTables
        .flatMap(oTable => Object.values<NanoObject>(getColumns(oTable)))
        .map(oColumn => oColumn.enum)
        .filter(isPgEnum),
    );

    // The Postgres schemas they use: public always exists
    const schemas = [...new Set(aNames)];
    const aSchemas = schemas.filter(sSchema => sSchema !== 'public').map(sName => pgSchema(sName));
    const oEntities = { ...[...aTables, ...oEnums, ...aSchemas] };

    // Only in those schemas
    const { hints, apply } = await pushSchema(oEntities, this.oClient, {
      schemas,
      tables: undefined,
      entities: undefined,
      extensions: undefined,
    });

    // Fails when it would lose data
    if (hints.length) {
      const sHints = hints.map(oHint => oHint.hint).join('; ');
      throw new NanoError(
        `The database "${this.sName}" cannot be pushed without losing data: ${sHints}. Run \`pnpm drizzle-kit push\` by hand.`,
      );
    }
    await apply();
  }
}
