import type { ReactNode } from 'react';
import type { useRouter } from 'next/navigation';
import type { Access } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type Controller from '../controllers/Controller';
import type Formatter from '../controllers/Formatter';
import type { Stores } from './store';

/** Props a component receives from its parent */
export type ComponentProps = NanoObject<any>;

/** What a controller and its views receive: the props, the stores, Next's router, the path, the access of the page's session and the formatter of the app */
export type ComponentContext = {
  props: ComponentProps;
  stores: Stores;
  router: ReturnType<typeof useRouter>;
  pathname: string;
  /** What the user of the page's session may do; `null` outside a page of `createPage` */
  access: Access | null;
  /** The text of a value by its type: the app's `Formatter`, one per tree */
  formatter: Formatter;
};

/** Renders a component with its controller and the props of this render */
export type View<C extends Controller> = (controller: C, props: ComponentProps) => ReactNode;
