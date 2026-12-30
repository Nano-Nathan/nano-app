import { STATUS_ERRORS } from '../const';
import type { BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';

/** The `ApiResponse` of a failure of Better Auth: its message is the key of its code */
export function failure(oBody?: NanoObject): NanoObject {
  return { ...oBody, success: false, type: 'error', message: `nano.auth.${oBody?.code}` };
}

/** A response of Better Auth, as an `ApiResponse` also when it fails before its hooks: its rate limit, an origin it does not trust, a path it does not have */
export async function answer(oResponse: Response): Promise<Response> {
  if (oResponse.status < 400) return oResponse;
  const oBody = await oResponse
    .clone()
    .json()
    .catch(() => undefined);
  if (oBody?.type) return oResponse;

  // Without a code, the key of its status
  const { status, headers } = oResponse;
  const sKey = STATUS_ERRORS[status] ?? 'nano.error.requestFailed';
  const oFailure = failure(oBody);
  return Response.json(oBody?.code ? oFailure : { ...oFailure, message: sKey }, {
    status,
    headers,
  });
}

/** Plugin of Better Auth that answers every request to its endpoints with an `ApiResponse` */
export default async function contract(): Promise<BetterAuthPlugin> {
  // Better Auth is an optional dependency: imported only when it is on
  const { APIError, createAuthMiddleware, isAPIError } = await import('better-auth/api');

  return {
    id: 'nano-app-contract',
    hooks: {
      after: [
        {
          // Only requests: the server's own calls (`api.getSession`) keep Better Auth's answer
          matcher: oContext => Boolean(oContext.request),
          handler: createAuthMiddleware(async oContext => {
            // A response of its own (a redirect, a page) goes as it is
            const oReturned = oContext.context.returned;
            if (oReturned instanceof Response) return;

            // A failure keeps its status, its message the key of its code; anything else is a success
            oContext.context.returned = isAPIError(oReturned)
              ? new APIError(oReturned.status, failure(oReturned.body))
              : { success: true, result: oReturned };
          }),
        },
      ],
    },
  };
}
