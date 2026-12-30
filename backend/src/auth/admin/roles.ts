import type { BetterAuthPlugin } from 'better-auth';

/** The names of the roles of the admin plugin: those of its options, else its default ones */
export async function roleNames(oAdmin: BetterAuthPlugin): Promise<string[]> {
  const { defaultRoles } = await import('better-auth/plugins/admin/access');
  return Object.keys(oAdmin.options?.roles ?? defaultRoles);
}

/** The `adminRoles` of the admin plugin, the highest of the app: a list or a text split by commas */
export function adminRoles(oAdmin: BetterAuthPlugin): string[] {
  const aRoles: string[] = [oAdmin.options?.adminRoles ?? 'admin'].flat();
  return aRoles.flatMap(sRoles => sRoles.split(','));
}
