

## Fix: Game Picker in Challenges Should Open Challenge Card on Game Page

### Problem
When a user picks a game from the challenges picker (in the profile's ActiveChallenges widget), it navigates to `/game/{id}` — but that just starts a normal game. The user then has to manually find and click "CHALLENGE A FRIEND" to set up the challenge. The flow should skip straight to showing the challenge creation card.

### Solution
Pass a navigation state flag `{ openChallenge: true }` when navigating from the GamePickerModal (when used in challenge context), and have GamePage auto-open the ChallengeButton modal when that flag is present.

### Changes

**1. `src/components/GamePickerModal.tsx`**
- Add an optional `mode` prop: `mode?: "play" | "challenge"` (default `"play"`)
- When `mode === "challenge"`, navigate with state `{ openChallenge: true }` instead of a plain link

**2. `src/components/ActiveChallenges.tsx`**
- Pass `mode="challenge"` to the `GamePickerModal`

**3. `src/components/ChallengeButton.tsx`**
- Accept an optional `autoOpen?: boolean` prop
- When `autoOpen` is true, set `open` to true on mount

**4. `src/pages/GamePage.tsx`**
- Read `location.state?.openChallenge` from navigation state
- Pass it as `autoOpen` to the `ChallengeButton` component
- Find where ChallengeButton is rendered and wire it up

