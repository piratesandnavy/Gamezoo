import { useState, useEffect, useCallback } from "react";

export type ShakeIntensity = "light" | "medium" | "heavy";

const SHAKE_DURATIONS: Record<ShakeIntensity, number> = {
  light: 200,
  medium: 300,
  heavy: 450,
};

/**
 * Returns a CSS class name to apply to the game container.
 * Listens for 'game-shake' CustomEvents dispatched by game-sounds.
 */
export function useScreenShake() {
  const [shakeClass, setShakeClass] = useState("");

  const triggerShake = useCallback((intensity: ShakeIntensity = "light") => {
    setShakeClass(`animate-shake-${intensity}`);
    const timer = setTimeout(() => setShakeClass(""), SHAKE_DURATIONS[intensity]);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const intensity = (e as CustomEvent<ShakeIntensity>).detail || "light";
      triggerShake(intensity);
    };
    window.addEventListener("game-shake", handler);
    return () => window.removeEventListener("game-shake", handler);
  }, [triggerShake]);

  return { shakeClass, triggerShake };
}
