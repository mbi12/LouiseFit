import { createContext, useContext } from 'react';

/**
 * True once the splash has finished. Anything that has to happen *in front of
 * her* — the goal celebration, for one — waits for this, because happening
 * behind a ten-second loader is the same as not happening.
 *
 * Its own module rather than App.tsx so screens can read it without importing
 * the thing that renders them.
 */
export const ReadyContext = createContext(false);

export function useAppReady(): boolean {
  return useContext(ReadyContext);
}
