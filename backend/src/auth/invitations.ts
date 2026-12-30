import { randomBytes } from 'node:crypto';
import { adminRoles } from './admin/roles';
import { INVITATION_AGE, TOKEN_LENGTH } from './const';
import link from './link';
import type { BetterAuthPlugin } from 'better-auth';
import type { NanoObject } from '@nano-app/core';
import type { InvitationOptions } from '../types/auth';

/** The invitation of a user: its token, which ends in the id of its user, and the link that brings it */
type Invitation = { token: string; url: string };

/** Key of the invitation of a user in Better Auth's verifications: one for each user */
export function keyOf(sId: string): string {
  return `invitation:${sId}`;
}

/** Whether a user has one of the `adminRoles`, the only ones that invite */
export function isInviter(oAdmin: BetterAuthPlugin, oUser?: NanoObject): boolean {
  const aAdmins = adminRoles(oAdmin);
  return Boolean(oUser?.role?.split(',').some((sRole: string) => aAdmins.includes(sRole)));
}

/** Which of some users are registered: those with an account, of a password or a provider */
export async function registered(oContext: NanoObject, aIds: string[]): Promise<Set<string>> {
  // Postgres takes no empty list
  if (!aIds.length) return new Set();

  // Every account of them: without a limit the adapter gives only the first ones
  const aAccounts: NanoObject[] = await oContext.adapter.findMany({
    model: 'account',
    where: [{ field: 'userId', operator: 'in', value: aIds }],
    limit: Number.MAX_SAFE_INTEGER,
  });
  return new Set(aAccounts.map(({ userId }) => userId));
}

/** The token of the invitation of a user still in force, for the email it has now */
export async function pending(
  oContext: NanoObject,
  oUser: NanoObject,
): Promise<string | undefined> {
  const oFound = await oContext.internalAdapter.findVerificationValue(keyOf(oUser.id));
  if (!oFound || new Date(oFound.expiresAt) <= new Date()) return undefined;
  const { token, email } = JSON.parse(oFound.value);
  return email === oUser.email ? token : undefined;
}

/** The user of an invitation in force, none when it was used, cancelled, replaced or expired */
export async function invited(
  oContext: NanoObject,
  sToken?: unknown,
): Promise<NanoObject | undefined> {
  if (typeof sToken !== 'string') return undefined;

  // The user its token ends with, not registered yet, whose invitation is this one
  const oUser = await oContext.internalAdapter.findUserById(sToken.slice(TOKEN_LENGTH));
  if (!oUser || (await pending(oContext, oUser)) !== sToken) return undefined;
  return (await registered(oContext, [oUser.id])).has(oUser.id) ? undefined : oUser;
}

/** A new invitation for a user, not saved yet */
export function create({ login }: InvitationOptions, { id, email }: NanoObject): Invitation {
  const sToken = randomBytes(TOKEN_LENGTH / 2).toString('hex') + id;
  return { token: sToken, url: link(login, { invitation: sToken, email }) };
}

/** Saves the invitation of a user in the place of the one before */
export async function save(
  { internalAdapter }: NanoObject,
  { id, email }: NanoObject,
  { token }: Invitation,
): Promise<void> {
  await internalAdapter.deleteVerificationByIdentifier(keyOf(id));
  await internalAdapter.createVerificationValue({
    identifier: keyOf(id),
    value: JSON.stringify({ token, email }),
    expiresAt: new Date(Date.now() + INVITATION_AGE),
  });
}
