

# Show Challenge & Claim Buttons to Anonymous Users

## Problem
1. **Daily Claim button** — only appears when `dailyInfo.completed` is true, but completion is tracked in localStorage so it works for guests. No auth gate issue there — need to verify the actual condition. The real issue may be that `dailyInfo.completed` isn't set for anonymous users.
2. **Challenge button on GameOverScreen** — line 504 explicitly checks `user && gameData`, hiding it entirely for logged-out users. Line 507-510 shows a passive "Sign in" text link instead.

## Fix

### 1. `src/components/games/GameOverScreen.tsx`
- Remove the `user &&` guard from the ChallengeButton render (line 504)
- Show `ChallengeButton` to everyone — it already handles the share/copy flow; we just need it to prompt login when a non-authenticated user clicks "Challenge"
- Remove the `!user` fallback text block (lines 507-510) since the button will now always be visible
- Keep consumables gated behind `user` (they spend gems, need an account)

### 2. `src/components/ChallengeButton.tsx`
- At the start of the challenge flow (when user clicks the button), check `isAuthenticated`
- If not authenticated, show a toast prompting sign-in and redirect to `/login` (or open login modal), then return early
- This way the button is always visible but interaction requires auth

### 3. `src/pages/GamePage.tsx` — Daily Claim button
- Remove auth requirement from the Claim button click handler
- When an anonymous user clicks Claim, prompt them to sign in (toast + redirect to `/login`) instead of silently doing nothing
- The button should always render when `dailyInfo.completed` is true regardless of auth state

