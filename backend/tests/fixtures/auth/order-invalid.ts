import OPTIONS from './options';
import type { AuthOptions } from '../../../src/types/auth';

/** Better Auth options of the tests, with its users by a field they lack */
const INVALID: AuthOptions = { ...OPTIONS, orderBy: { users: { nowhere: 'asc' } } };

export default INVALID;
