import { useEffect, useRef, useMemo } from "react";

/* ── Tesla browser detection ─────────────────── */
function detectTesla(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return ua.includes("Tesla") || (ua.includes("QtWebEngine") && ua.includes("Linux"));
}

let _isTesla: boolean | null = null;
export function isTeslaBrowser(): boolean {
  if (_isTesla === null) _isTesla = detectTesla();
  return _isTesla;
}

export function getDeviceType(): "tesla" | "mobile" | "tablet" | "desktop" {
  if (isTeslaBrowser()) return "tesla";
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (ua.includes("Android") && !ua.includes("Mobile"))) return "tablet";
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return "mobile";
  return "desktop";
}

/* ── Types ────────────────────────────────────── */
export interface TeslaActions {
  onUp?: () => void;
  onDown?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onConfirm?: () => void;
  onBack?: () => void;
}

/* ── Hook ─────────────────────────────────────── */
export function useTeslaInput(actions: TeslaActions, enabled = true): { isTesla: boolean } {
  const isTesla = useMemo(() => isTeslaBrowser(), []);
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  // Steering wheel scroll handler
  useEffect(() => {
    if (!enabled || !isTesla) return;
    const accumulator = { y: 0 };
    const THRESHOLD = 40;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      accumulator.y += e.deltaY;

      if (accumulator.y > THRESHOLD) {
        actionsRef.current.onDown?.();
        accumulator.y = 0;
      } else if (accumulator.y < -THRESHOLD) {
        actionsRef.current.onUp?.();
        accumulator.y = 0;
      }
    };

    document.addEventListener("wheel", handleWheel, { passive: false });
    return () => document.removeEventListener("wheel", handleWheel);
  }, [enabled, isTesla]);

  // Gamepad polling
  useEffect(() => {
    if (!enabled || !isTesla) return;
    let animId: number;
    let gamepadIndex: number | null = null;
    let prevButtons: boolean[] = [];
    const DEAD_ZONE = 0.5;

    const onConnect = (e: GamepadEvent) => {
      gamepadIndex = e.gamepad.index;
    };
    const onDisconnect = (e: GamepadEvent) => {
      if (e.gamepad.index === gamepadIndex) gamepadIndex = null;
    };

    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);

    const poll = () => {
      if (gamepadIndex !== null) {
        const gp = navigator.getGamepads()[gamepadIndex];
        if (gp) {
          const a = actionsRef.current;
          const pressed = (idx: number) => !!gp.buttons[idx]?.pressed;
          const wasPressed = (idx: number) => !!prevButtons[idx];

          if (pressed(12) && !wasPressed(12)) a.onUp?.();
          if (pressed(13) && !wasPressed(13)) a.onDown?.();
          if (pressed(14) && !wasPressed(14)) a.onLeft?.();
          if (pressed(15) && !wasPressed(15)) a.onRight?.();
          if (pressed(0) && !wasPressed(0)) a.onConfirm?.();
          if (pressed(1) && !wasPressed(1)) a.onBack?.();

          // Left stick
          const lsy = gp.axes[1] ?? 0;
          const lsx = gp.axes[0] ?? 0;
          if (Math.abs(lsy) > DEAD_ZONE) {
            if (lsy < 0) a.onUp?.(); else a.onDown?.();
          }
          if (Math.abs(lsx) > DEAD_ZONE) {
            if (lsx < 0) a.onLeft?.(); else a.onRight?.();
          }

          prevButtons = gp.buttons.map(b => b?.pressed || false);
        }
      }
      animId = requestAnimationFrame(poll);
    };

    animId = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
    };
  }, [enabled, isTesla]);

  return { isTesla };
}
