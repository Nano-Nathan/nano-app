import { NanoError } from '@nano-app/core';
import { create, isInviter, keyOf, pending, registered, save } from '../invitations';
import { ACTION_BODY, USER_ROUTES } from './const';
import type { Request } from 'express';
import type { IncomingHttpHeaders } from 'node:http';
import type { Auth as BetterAuthInstance, BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { RouteEntry } from '../../types/route';
import type { InvitationOptions } from '../../types/auth';

/** What an action does to its user, for a request */
type Run = (oUser: NanoObject, oReq: Request) => Promise<NanoObject>;

/** The actions on the users: which apply to each one, and their routes */
export default class UserActions {
  constructor(
    private readonly oAuth: BetterAuthInstance<any>,
    private readonly fnHeaders: (oHeaders: IncomingHttpHeaders) => Headers,
    private readonly oAdmin: BetterAuthPlugin,
    private readonly oInvitations?: InvitationOptions,
  ) {}

  /** The names of the actions that apply to each user, for the user of a session */
  public async of(aUsers: NanoObject[], oSession?: NanoObject): Promise<string[][]> {
    // Only the `adminRoles` invite, and only who is not registered
    const oContext = await this.oAuth.$context;
    const isInviting = Boolean(this.oInvitations) && isInviter(this.oAdmin, oSession?.user);
    const oRegistered = isInviting
      ? await registered(
          oContext,
          aUsers.map(({ id }) => id),
        )
      : undefined;

    return Promise.all(
      aUsers.map(async oUser => {
        // Nobody bans oneself
        const aBan = oUser.id === oSession?.user.id ? [] : [oUser.banned ? 'unban' : 'ban'];
        if (!oRegistered || oRegistered.has(oUser.id)) return aBan;
        const aInvite = (await pending(oContext, oUser)) ? ['reinvite', 'uninvite'] : ['invite'];
        return [...aInvite, ...aBan];
      }),
    );
  }

  /** Their routes, each a `POST` of an id; 400 when it does not apply */
  public routes(): NanoObject<RouteEntry> {
    const oRuns: NanoObject<Run> = {
      ban: this.admin('banUser'),
      unban: this.admin('unbanUser'),
      ...(this.oInvitations && {
        invite: this.invite,
        reinvite: this.invite,
        uninvite: this.uninvite,
      }),
    };
    const aRoutes = Object.entries(oRuns).map(([sName, fnRun]) => [
      `/users/${sName}`,
      this.route(sName, fnRun),
    ]);
    return Object.fromEntries(aRoutes);
  }

  /** The route of an action */
  private route(sName: string, fnRun: Run): RouteEntry {
    const { permissions, isInvite } = USER_ROUTES[sName];
    return {
      POST: {
        permissions,
        handler: async (req, { session }) => {
          // Only the `adminRoles` invite, whatever else their permissions say
          if (isInvite && !isInviter(this.oAdmin, session?.user))
            throw new NanoError('nano.error.forbidden', 403);

          // Its id, from a valid body, of a user that exists
          const oBody = ACTION_BODY.safeParse(req.body);
          if (!oBody.success) throw new NanoError('nano.error.invalidBody', 400);
          const { internalAdapter } = await this.oAuth.$context;
          const oUser = await internalAdapter.findUserById(oBody.data.id);
          if (!oUser) throw new NanoError('nano.error.notFound', 404);

          // Runs it when it applies
          const [aNames] = await this.of([oUser], session);
          if (!aNames.includes(sName)) throw new NanoError('nano.error.notApplicable', 400);
          return { result: await fnRun(oUser, req) };
        },
      },
    };
  }

  /** An endpoint of the admin plugin, which checks its own permission, as an action */
  private admin(sEndpoint: string): Run {
    return async ({ id }, oReq) => {
      const oApi: NanoObject = this.oAuth.api;
      const headers = this.fnHeaders(oReq.headers);
      return (await oApi[sEndpoint]({ body: { userId: id }, headers })).user;
    };
  }

  /** Invites a user in the place of any invitation before: mails its link when the app says how, and answers it to share */
  private invite: Run = async oUser => {
    const oContext = await this.oAuth.$context;
    const { sendInvitation } = this.oInvitations!;
    const oInvitation = create(this.oInvitations!, oUser);
    await save(oContext, oUser, oInvitation);
    const { url } = oInvitation;
    const { email, role } = oUser;
    if (sendInvitation) await oContext.runInBackgroundOrAwait(sendInvitation({ email, role, url }));
    return { url };
  };

  /** Cancels the invitation of a user, who stays */
  private uninvite: Run = async ({ id }) => {
    const { internalAdapter } = await this.oAuth.$context;
    await internalAdapter.deleteVerificationByIdentifier(keyOf(id));
    return { id };
  };
}
