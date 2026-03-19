# ResultCard Redesign & Pet Sticker Integration

## Summary

Redesign the ResultCard modal: move X and Share buttons to top corners of the card itself, replace the URL block with "Play it on gamezoo.app" text, and add the user's home pet as a decorative sticker on the card. Since all games already route through `GameOverScreen` which renders `ResultCard`, no other files need updating.

## Changes

### 1. ResultCard Modal Layout (`src/components/games/ResultCard.tsx`)

**Move buttons into card corners:**

- Remove the separate button row below the card in the modal
- Add a top bar inside the card (absolute positioned over the accent stripe): Share icon (left corner), X close (right corner)
- Both are small icon-only circular buttons with subtle backgrounds

**Update "Play it on" section:**

- Replace the URL display and `GAMEZOO.LOVABLE.APP` branding with a single clean line: `"Play it on gamezoo.app"` styled as a subtle CTA

**Add pet sticker:**

- Accept new optional prop `petEmoji?: string` (the user's pet emoji)
- Render the pet emoji as a tilted sticker in the bottom-right corner of the card, overlapping the edge slightly (absolute positioned, rotated ~12deg, with a subtle drop shadow)
- If no pet exists, skip rendering it
- This keeps it lightweight — just an emoji, no Supabase call inside the card

### 2. Pass Pet Data from GameOverScreen (`src/components/games/GameOverScreen.tsx`)

- Fetch the user's pet emoji with a simple Supabase query in `GameOverScreen` (similar to how `Navbar.tsx` and `Profile.tsx` already do it)
- Pass `petEmoji` prop to `ResultCard`

## Technical Details

**ResultCard.tsx:**

- New prop: `petEmoji?: string`
- Card inner layout becomes `relative` to position corner buttons and pet sticker
- Share button: top-left, `absolute top-2 left-2`, icon-only `Share2`, circular, `w-7 h-7`
- Close button: top-right, `absolute top-2 right-2`, icon-only `X`, circular, `w-7 h-7`
- Pet sticker: `absolute -bottom-3 -right-3 text-3xl rotate-12` with drop shadow
- Remove the separate `<div className="flex gap-2">` buttons below card in modal
- use the style of the top border of the card for all borders an double its thickness.
- Replace lines 157-166 (URL block + branding) with single `"Play it on gamezoo.app"` text

**GameOverScreen.tsx:**

- Add `useEffect` to fetch pet emoji from `home_pets` table when `user` is available
- Pass `petEmoji={petEmoji}` to `ResultCard`