import { useState } from "react";

/** Closing a sheet: a 150ms fade first, then the state change, so open and close read as one gesture.
 *  Reduced motion closes at once. */
export function useClosing(close: () => void) {
  const [closing, setClosing] = useState(false);
  const request = () => {
    if (closing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return close();
    setClosing(true);
    setTimeout(() => {
      close();
      setClosing(false);
    }, 150);
  };
  return [closing, request] as const;
}
