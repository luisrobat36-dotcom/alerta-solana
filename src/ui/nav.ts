import { createContext, useContext } from 'react';

export type Route =
  | { name: 'watchlist' }
  | { name: 'search' }
  | { name: 'token'; mint: string }
  | { name: 'settings' };

export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
}
export const NavCtx = createContext<Nav>({ push: () => {}, pop: () => {} });
export const useNav = () => useContext(NavCtx);
