import OPTIONS from './options';
import type { AuthOptions } from '../../../src/types/auth';

/** Better Auth options of the tests, with its users by name by default */
const ORDERED: AuthOptions = { ...OPTIONS, orderBy: { users: { name: 'asc' } } };

export default ORDERED;
