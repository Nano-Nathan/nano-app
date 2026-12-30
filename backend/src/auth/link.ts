import type { NanoObject } from '@nano-app/core';

/** The url of a page with values in its query, those without one left out */
export default function link(sPage: string, oQuery: NanoObject<string | undefined>): string {
  const oUrl = new URL(sPage);
  for (const [sName, sValue] of Object.entries(oQuery)) {
    if (sValue) oUrl.searchParams.set(sName, sValue);
  }
  return oUrl.href;
}
