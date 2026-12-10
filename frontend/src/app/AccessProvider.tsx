'use client';

import { createContext, use } from 'react';
import type { ReactNode } from 'react';
import type { Access } from '@nano-app/core/types/api';

/** What the user of the page's session may do; none outside a page of `createPage` */
const AccessContext = createContext<Access | null>(null);

/** Gives the tree of a page the access of its session, as the backend answered it for this render */
export function AccessProvider({
  access,
  children,
}: {
  access: Access;
  children: ReactNode;
}): ReactNode {
  return <AccessContext value={access}>{children}</AccessContext>;
}

/** The access of the page's session; none outside a page of `createPage` */
export function useAccess(): Access | null {
  return use(AccessContext);
}
