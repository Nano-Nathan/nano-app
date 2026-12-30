import { AUTH_PATH } from '@nano-app/core/const';
import { AUTH_NAME, PRIVATE_NETWORKS } from '../const';
import DatabaseManager from '../database/DatabaseManager';
import BetterAuth from '../database/clients/BetterAuth';
import Access from './Access';
import AuthRoles from './admin/AuthRoles';
import AuthUsers from './admin/AuthUsers';
import UserActions from './admin/actions';
import reset from './reset';
import { createInitial, inviteInitial, userPlugins } from './users';
import contract, { answer } from './plugins/contract';
import resetToken from './plugins/resetToken';
import session from './plugins/session';
import type { NanoObject } from '@nano-app/core';
import type { Mount } from '../types/app';
import type { PluginConfig } from '../types/plugin';
import type { RouteEntry } from '../types/route';
import type { AuthOptions } from '../types/auth';

/** Better Auth of the app: its tables in `nano_auth`, its endpoints and its users and roles; `Access` checks each request */
export default abstract class Auth {
  private static oPlugin: PluginConfig = { name: AUTH_NAME };
  /** Invites its initial admin; nothing without one */
  private static fnInvite?: () => Promise<void>;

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
    const oFullOptions = {
      ...oRest,
      basePath,
      emailAndPassword: reset(oRest.emailAndPassword),
      // Its standard users, its session with its access, and its answers in the ApiResponse of the framework, after the app's plugins
      plugins: [
        ...(oRest.plugins ?? []),
        ...(await userPlugins(oOptions, oAdmin)),
        await session(sRole => Access.role(sRole)),
        await resetToken(),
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
    if (admin && oAdmin) {
      await createInitial(oAuth, oOptions, oAdmin);
      this.fnInvite = () => inviteInitial(oAuth, oOptions);
    }

    // Its users and roles with crud's contract, and the actions on a user, when its admin plugin is on
    const oRoutes: NanoObject<RouteEntry> = {};
    if (oAdmin) {
      // Its actions before the users, whose `/:id` would take their path
      const oActions = new UserActions(oAuth, fromNodeHeaders, oAdmin, invitations);
      Object.assign(oRoutes, oActions.routes());
      const oUsers = new AuthUsers(oAuth, fromNodeHeaders, oActions, orderBy?.users);
      oRoutes['/users'] = oUsers.route();
      oRoutes['/roles'] = new AuthRoles(oAdmin).route();
    }
    this.oPlugin = { name: AUTH_NAME, basePath, routes: oRoutes };
    const fnHandler = toNodeHandler(async oRequest => answer(await oAuth.handler(oRequest)));
    return [{ path: `${basePath}/{*path}`, handler: fnHandler }];
  }

  /** Invites its initial admin, once the plugins that may mail it are mounted */
  public static async invite(): Promise<void> {
    await this.fnInvite?.();
  }

  /** Routes of nano-app over Better Auth, mounted before its endpoints; none while it is off */
  public static plugin(): PluginConfig {
    return this.oPlugin;
  }
}
