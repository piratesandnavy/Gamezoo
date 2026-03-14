import { useEffect } from "react";

/**
 * Calls `onStart` when SPACE is pressed, only when `enabled` is true.
 * Use for start/restart screens in games.
 */
export function useSpaceStart(onStart: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onStart, enabled]);
}
