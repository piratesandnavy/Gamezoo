

# Streamline "Build This Game" into the Existing Form

## Problem
The "BUILD THIS GAME" section has its own separate textarea, duplicating the idea input. Users should type their idea once in the existing textarea and then choose: submit as a suggestion, or have AI build it.

The AI generation also takes a long time with no feedback beyond a spinner.

## Changes

### 1. `src/components/SuggestGameForm.tsx` — Merge inputs, add waiting experience

**Remove** the entire "BUILD THIS GAME" bottom section (lines 353-436) including the separate `buildPrompt` state and its `Textarea`.

**Replace** with a second button next to "SUBMIT IDEA" that reads "BUILD THIS GAME ✨" and uses the existing `idea` state as the prompt.

Layout becomes:
```text
[Name]  [Email]
[Idea textarea — shared for both flows]
[SUBMIT IDEA]  [BUILD THIS GAME ✨ (PRO badge if not pro)]
```

- The BUILD button calls `handleBuildGame` using `idea` instead of `buildPrompt`
- Remove `buildPrompt` / `setBuildPrompt` state entirely
- Keep the pro/auth gating logic on the BUILD button click handler (not visibility — button always shows, but non-pro click triggers upgrade prompt)

**Waiting experience** — replace the bare spinner with an animated "building" overlay:
- Fun rotating tips/facts while waiting (e.g. "Laying out pixels…", "Adding power-ups…", "Polishing the fun…", "Teaching the AI to play…") cycling every 2-3 seconds
- A progress-style animation (indeterminate animated bar or pulsing game controller icon)
- The preview iframe appears when done, same as now

### 2. No other files change

This is purely a UI refactor within `SuggestGameForm.tsx`. The edge function, renderer, and admin dashboard remain untouched.

## Technical Details

- `buildPrompt` references replaced with `idea`
- Validation: `idea.trim().length < 10` check stays on BUILD click
- The two buttons sit in a flex row: SUBMIT IDEA (left) and BUILD THIS GAME (right)
- Building state disables both buttons and shows the animated waiting card below the form
- Waiting messages array: `["Laying out pixels…", "Adding power-ups…", "Teaching enemies to fight…", "Polishing the fun…", "Almost there…"]` — cycle with `setInterval` every 2.5s

