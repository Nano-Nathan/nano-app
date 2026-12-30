import { AUTH_PATH } from '@nano-app/core/const';
import { AUTH_NAME, PRIVATE_NETWORKS } from '../const';
import DatabaseManager from '../database/DatabaseManager';
import BetterAuth from '../database/clients/BetterAuth';
import Access from './Access';
import AuthRoles from './admin/AuthRoles';
import AuthUsers from './admin/AuthUsers';
import actions from './admin/actions';
import reset from './reset';
import { createInitial, userPlugins } from './users';
import contract from './plugins/contract';
import session from './plugins/session';
import { initialEmail } from './plugins/setup';
import type { NanoObject } from '@nano-app/core';
import type { Mount } from '../types/app';
import type { PluginConfig } from '../types/plugin';
import type { RouteEntry } from '../types/route';
import type { AuthOptions } from '../types/auth';

/** Better Auth of the app: its tables in `nano_auth`, its endpoints and its users and roles; `Access` checks each request */
export default abstract class Auth {
  private static oPlugin: PluginConfig = { name: AUTH_NAME };

  /** Mounts its database and creates the instance; its endpoints, none without options */
  public static async init(oOptions?: AuthOptions): Promise<Mount[]> {
    // Without options Better Auth stays off
    if (!oOptions) return [];

    // Better Auth is an optional dependency: imported only when it is on
    const { betterAuth } = await import('better-auth');
    const { fromNodeHeaders, toNodeHandler } = await import('better-auth/node');

    // Its options, trusting the private proxies and with reset links to the frontend
    const {
      database = { push: true },
      orderBy,
      admin,
      invitations,
      advanced,
      basePath = AUTH_PATH,
      ...oRest
    } = oOptions;
    const oAdmin = oRest.plugins?.find(oPlugin => oPlugin.id === 'admin');
    const sInitial = admin && initialEmail(admin);
    const oFullOptions = {
      ...oRest,
      basePath,
      emailAndPassword: reset(oRest.emailAndPassword),
      // Its standard users, its session with its access, and its answers in the ApiResponse of the framework, after the app's plugins
      plugins: [
        ...(oRest.plugins ?? []),
        ...(await userPlugins(oOptions, oAdmin)),
        await session(sRole => Access.role(sRole), sInitial),
        await contract(),
      ],
      advanced: {
        ...advanced,
        ipAddress: { trustedProxies: PRIVATE_NETWORKS, ...advanced?.ipAddress },
      },
    };

    // Its tables in their own schema, applied as its database says
    const oDatabase = await DatabaseManager.mount(
      new BetterAuth(AUTH_NAME, database, oFullOptions),
    );

    // The instance, which checks each request, and its endpoints
    const oAuth = betterAuth({ ...oFullOptions, database: oDatabase });
    Access.mount(oAuth, fromNodeHeaders);
    if (admin && oAdmin) await createInitial(oAuth, admin, oAdmin);

    // Its users and roles with crud's contract, and the actions on a user, when its admin plugin is on
    const oRoutes: NanoObject<RouteEntry> = oAdmin
      ? {
          // Its actions before the users, whose `/:id` would take their path
          ...actions(oAuth, fromNodeHeaders),
          '/users': new AuthUsers(oAuth, fromNodeHeaders, orderBy?.users).route(),
          '/roles': new AuthRoles(oAdmin).route(),
        }
      : {};
    this.oPlugin = { name: AUTH_NAME, basePath, routes: oRoutes };
    return [{ path: `${basePath}/{*path}`, handler: toNodeHandler(oAuth) }];
  }

  /** Routes of nano-app over Better Auth, mounted before its endpoints; none while it is off */
  public static plugin(): PluginConfig {
    return this.oPlugin;
  }
}
