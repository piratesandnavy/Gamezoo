

# Flash the "SIGN IN" button on auth-wall toast

## What changes

1. **Add a custom event dispatch** — When any auth-wall toast fires (e.g., from `ChallengeButton`, `DailyChallenge`, or any guest-gated action), dispatch a `window` custom event like `"flash-signin"`.

2. **Listen in Navbar** — Add a `useEffect` in `Navbar.tsx` that listens for the `"flash-signin"` event. When received, set a `signinFlashing` state to `true`, then auto-clear it after 3 seconds.

3. **Apply flash animation** — When `signinFlashing` is true, add an animation class to the SIGN IN button (pulsing glow or scale throb using the existing `pulse-glow` keyframe or a new rapid `signin-flash` keyframe that toggles opacity/scale).

4. **Update ChallengeButton** — After the `toast(...)` call in the guest gate, add `window.dispatchEvent(new Event("flash-signin"))`.

5. **Reusable pattern** — Any future auth-wall toast just needs to fire `window.dispatchEvent(new Event("flash-signin"))` to trigger the same effect.

## Files to edit

- `src/components/Navbar.tsx` — Add flash state + listener + conditional class on the SIGN IN button
- `src/components/ChallengeButton.tsx` — Dispatch `flash-signin` event alongside the toast
- `tailwind.config.ts` — Optionally add a `signin-flash` keyframe if the existing `pulse-glow` isn't punchy enough (rapid border/bg throb)

