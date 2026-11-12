import { useEffect, useRef } from "react";

/** Timeouts for a replay: `at` schedules a step, `clear` drops the ones still pending (a new replay, or leaving the page). */
export function useTimers() {
  const ids = useRef<number[]>([]);
  const clear = () => {
    ids.current.forEach(clearTimeout);
    ids.current = [];
  };
  useEffect(() => clear, []);
  const at = (ms: number, step: () => void) => {
    ids.current.push(window.setTimeout(step, ms));
  };
  return { at, clear };
}
