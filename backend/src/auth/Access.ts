import { Logger, NanoError } from '@nano-app/core';
import type { Request } from 'express';
import type { IncomingHttpHeaders } from 'node:http';
import type { Auth as BetterAuthInstance } from 'better-auth';
import type { Access as AccessMap, NanoObject } from '@nano-app/core';

/** What each request and each session may do: its session, its permissions and the access of its role */
export default abstract class Access {
  private static oAuth?: BetterAuthInstance<any>;
  private static fnHeaders?: (oHeaders: IncomingHttpHeaders) => Headers;
  /** The permissions of each action of each route, by its path */
  private static oRules: NanoObject<NanoObject<NanoObject<string[]> | undefined>> = {};
  /** The access of each role, worked out once */
  private static oRoles = new Map<string | undefined, Promise<AccessMap>>();

  /** Takes the instance of Better Auth and how it reads the headers of a request */
  public static mount(
    oAuth: BetterAuthInstance<any>,
    fnHeaders: (oHeaders: IncomingHttpHeaders) => Headers,
  ): void {
    this.oAuth = oAuth;
    this.fnHeaders = fnHeaders;
  }

  /** The session of a request; 401 without one unless public, 403 without the permissions or before its setup */
  public static async guard(
    oReq: Request,
    isPublic: boolean,
    oPermissions?: NanoObject<string[]>,
  ): Promise<NanoObject | undefined> {
    // With Better Auth on, a route needs a session unless it is public
    const oSession = await this.session(oReq);
    if (this.oAuth && !oSession && !isPublic)
      throw new NanoError('nano.error.notAuthenticated', 401);

    // An initial admin only reaches the public ones before its setup
    if (oSession?.setup && !isPublic) throw new NanoError('nano.auth.SETUP_REQUIRED', 403);

    // Checks the permissions, unless the route is public
    const isAllowed = await this.isGranted(oSession, isPublic ? undefined : oPermissions);
    if (!isAllowed) throw new NanoError('nano.error.forbidden', 403);
    return oSession;
  }

  /** Keeps the permissions of the actions of a route, for the access of each session */
  public static register(
    sPath: string,
    oPermissions: NanoObject<NanoObject<string[]> | undefined>,
  ): void {
    this.oRules[sPath] = { ...this.oRules[sPath], ...oPermissions };

    // Warns when Better Auth is on without the plugin that checks them
    const hasPermissions = Object.values(oPermissions).some(Boolean);
    if (hasPermissions && this.oAuth && !this.checker())
      Logger.warn(`Permissions of "${sPath}" are not checked: add Better Auth's admin plugin`);
  }

  /** What a role may do on every route: `true` on each action it is granted; worked out once per role */
  public static role(sRole?: string): Promise<AccessMap> {
    if (!this.oRoles.has(sRole)) this.oRoles.set(sRole, this.grants({ user: { role: sRole } }));
    return this.oRoles.get(sRole) as Promise<AccessMap>;
  }

  /** The session of a request, when it has one */
  private static async session(oReq: Request): Promise<NanoObject | undefined> {
    // Before the mount there is no instance, so no session
    if (!this.oAuth || !this.fnHeaders) return undefined;

    // Asks Better Auth with the headers of the request
    const headers = this.fnHeaders(oReq.headers);
    return (await this.oAuth.api.getSession({ headers })) ?? undefined;
  }

  /** The actions of every route the user of a session is granted */
  private static async grants(oSession: NanoObject): Promise<AccessMap> {
    // Each action of each route, granted or not
    const aChecks = Object.entries(this.oRules).flatMap(([sPath, oActions]) =>
      Object.entries(oActions).map(async ([sAction, oPermissions]) => ({
        sPath,
        sAction,
        isGranted: await this.isGranted(oSession, oPermissions),
      })),
    );

    // Only the granted ones, by path
    const oAccess: AccessMap = {};
    for (const { sPath, sAction, isGranted } of await Promise.all(aChecks)) {
      if (isGranted) oAccess[sPath] = { ...oAccess[sPath], [sAction]: true };
    }
    return oAccess;
  }

  /** What checks the permissions: only Better Auth's admin plugin has it, unknown to the type of the instance */
  private static checker(): NanoObject['userHasPermission'] {
    const oApi: NanoObject | undefined = this.oAuth?.api;
    return oApi?.userHasPermission;
  }

  /** Whether the user of a session has the permissions; always without the admin plugin or permissions */
  private static async isGranted(
    oSession?: NanoObject,
    oPermissions?: NanoObject<string[]>,
  ): Promise<boolean> {
    // Nothing to check without the admin plugin or permissions
    const fnCheck = this.checker();
    if (!fnCheck || !oPermissions) return true;

    // Asks it about the role of the user
    const { success } = await fnCheck({
      body: { userId: oSession?.user.id, role: oSession?.user.role, permissions: oPermissions },
    });
    return success;
  }
}
