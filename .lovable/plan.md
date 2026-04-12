

## Plan: Separate plain link vs. rich preview link for QR, Copy, and Share

### Current State
- `challengeLink` = rich share URL (edge function with OG metadata): used for QR code, copy button, and share button
- `vanityLink` = plain URL (`gamezoo.app/challenge/username/gameId`): only displayed visually

### Changes Needed (single file: `src/components/ChallengeButton.tsx`)

1. **QR code** (line 362): Change from `challengeLink` to `vanityLink` so the QR encodes the plain URL
2. **Copy button** (line 81-85): Change `copyLink` to copy `vanityLink` instead of `challengeLink`
3. **Share button** (line 383): Keep using `challengeLink` (the rich preview URL) — no change needed

This is a 3-line change in one file.

