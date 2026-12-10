import type { ReactNode } from 'react';
import type { useRouter } from 'next/navigation';
import type { Access } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type Controller from '../controllers/Controller';
import type { Stores } from './store';

/** Props a component receives from its parent */
export type ComponentProps = NanoObject<any>;

/** What a controller and its views receive: the props, the stores, Next's router, the path and the access of the page's session */
export type ComponentContext = {
  props: ComponentProps;
  stores: Stores;
  router: ReturnType<typeof useRouter>;
  pathname: string;
  /** What the user of the page's session may do; `null` outside a page of `createPage` */
  access: Access | null;
};

/** Renders a component with its controller and the props of this render */
export type View<C extends Controller> = (controller: C, props: ComponentProps) => ReactNode;
