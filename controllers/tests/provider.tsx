import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { Formatter, NanoAppProvider } from '@nano-app/frontend';
import type { ReactNode } from 'react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

// Router of the app that goes nowhere
const oRouter: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: () => {},
  bfcacheId: '',
};

/** Formatter of the tests' app: a type of its own */
class TestFormatter extends Formatter {
  /** A name with an at */
  protected at(sValue: string): string {
    return `@${sValue}`;
  }
}

/** The provider inside a router of the app, like the root layout of Next */
export default function TestApp({ children }: { children: ReactNode }): ReactNode {
  return (
    <AppRouterContext.Provider value={oRouter}>
      <NanoAppProvider formatter={TestFormatter}>{children}</NanoAppProvider>
    </AppRouterContext.Provider>
  );
}
