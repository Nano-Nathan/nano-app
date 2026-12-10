import Model from '../../model/Model';
import type { BetterAuthPlugin } from 'better-auth';
import type { ModelField, NanoObject } from '@nano-app/core';

/** The roles of Better Auth's admin plugin, read only: each one's name is its id and its text */
export default class AuthRoles extends Model {
  private readonly oAdmin: BetterAuthPlugin;
  /** Its roles, once its route mounts */
  private aRoles!: NanoObject[];

  /** The roles of the admin plugin */
  constructor(oAdmin: BetterAuthPlugin) {
    super();
    this.oAdmin = oAdmin;
  }

  /** Takes the roles of its options, else the default ones of the plugin */
  protected async init(): Promise<void> {
    const { defaultRoles } = await import('better-auth/plugins/admin/access');
    const oRoles: NanoObject = this.oAdmin.options?.roles ?? defaultRoles;
    this.aRoles = Object.keys(oRoles).map(id => ({ id, name: id }));
  }

  /** Its id and its name */
  public async fields(): Promise<ModelField[]> {
    return [
      { name: 'id', type: 'string' },
      { name: 'name', type: 'string' },
    ];
  }

  /** Every role: a query does not filter them */
  public async list(): Promise<NanoObject[]> {
    return this.aRoles;
  }

  /** The role of a name */
  public async read(sId: string): Promise<NanoObject | undefined> {
    return this.aRoles.find(({ id }) => id === sId);
  }

  /** Reading them asks to list the users */
  protected permissions(): NanoObject<string[]> {
    return { user: ['list'] };
  }
}
