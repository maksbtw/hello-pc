import { createContext, useContext } from 'react';

/** True once the hero sheet lies still (rolled, or its still is up): what's drawn on it may start. */
export const SheetReady = createContext(false);
export const useSheetReady = () => useContext(SheetReady);
