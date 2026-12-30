import { createRoute } from '../../../../src/lib/creators';

/** Throws a status that is not one of an error, or one without a message */
export default createRoute({
  GET: async () => {
    throw { status: 'ENOENT', message: 'secret' };
  },
  POST: async () => {
    throw { status: 409 };
  },
});
