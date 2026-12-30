import { Logger, NanoError } from '@nano-app/core';
import { failure } from '../../auth/plugins/contract';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { NanoObject } from '@nano-app/core';

/** Turns every unmatched request into a 404 for the error handler */
export const notFoundHandler: RequestHandler = (_oReq, _oRes, fnNext) => {
  fnNext(new NanoError('nano.error.notFound', 404));
};

/** What was thrown, with its status and its message */
function thrown(oError: any): NanoObject {
  // A string is a bad request
  if (typeof oError === 'string') return new NanoError(oError, 400);
  if (oError?.name !== 'APIError') return oError;

  // Better Auth's has its status as a text, and the number apart; without a code, the status is its key
  const { status, statusCode, body } = oError;
  return { ...failure({ code: status, ...body }), status: statusCode };
}

/** Answers anything a handler throws as an ApiResponse */
export const errorHandler: ErrorRequestHandler = (oError, _oReq, oRes, _fnNext) => {
  // Answers its status, 500 without one
  const oThrown = thrown(oError);
  const iStatus = oThrown?.status ?? 500;
  const sMessage = iStatus < 500 ? oThrown.message : 'nano.error.internal';

  // A server error is logged in full, with what was thrown
  if (iStatus >= 500) Logger.error(sMessage, oError);

  // Answers with the status and the body
  oRes.status(iStatus).json({ success: false, type: oThrown.type ?? 'error', message: sMessage });
};
