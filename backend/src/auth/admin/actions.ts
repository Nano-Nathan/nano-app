import { NanoError } from '@nano-app/core';
import { ACTION_BODY, BAN_ACTIONS } from './const';
import type { IncomingHttpHeaders } from 'node:http';
import type { Auth as BetterAuthInstance } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { RouteEntry } from '../../types/route';

/** The actions on the users beside their route, each a `POST` of an id: ban and unban; 400 when it does not apply */
export default function actions(
  oAuth: BetterAuthInstance<any>,
  fnHeaders: (oHeaders: IncomingHttpHeaders) => Headers,
): NanoObject<RouteEntry> {
  const aRoutes = Object.entries(BAN_ACTIONS).map(([sName, { isBan, endpoint }]) => {
    const oRoute: RouteEntry = {
      POST: {
        permissions: { user: ['ban'] },
        handler: async (req, { session }) => {
          // Its id, from a valid body
          const oBody = ACTION_BODY.safeParse(req.body);
          if (!oBody.success) throw new NanoError('nano.error.invalidBody', 400);
          const { id } = oBody.data;

          // A user that exists, not already so, and not oneself
          const { internalAdapter } = await oAuth.$context;
          const oUser: NanoObject | null = await internalAdapter.findUserById(id);
          if (!oUser) throw new NanoError('nano.error.notFound', 404);
          const isApplicable = Boolean(oUser.banned) !== isBan && id !== session?.user.id;
          if (!isApplicable) throw new NanoError('nano.error.notApplicable', 400);

          // Runs it through the admin plugin, which checks its own permission
          const oApi: NanoObject = oAuth.api;
          const { user } = await oApi[endpoint]({
            body: { userId: id },
            headers: fnHeaders(req.headers),
          });
          return { result: user };
        },
      },
    };
    return [`/users/${sName}`, oRoute];
  });
  return Object.fromEntries(aRoutes);
}
