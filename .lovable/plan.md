## Add Home Pet Featured Card to Index Page

### What

Add a warm, visually distinct featured card on the main Index page (swap with hero message box) that introduces Home Pet and links to `/home-pet`. Positioned above the game grid (before the Daily Challenge / search area; as second page to the hero message "one portal..."), it stands out from the neon game cards with a hint of the healing aesthetic.

### Implementation

**File: `src/pages/Index.tsx**`

Add a new section between the hero and Daily Challenge area (line ~333) and place it as horizontal swipe without swipe dots or arrow. The card:

- Uses a warm gradient background (cream/rose tones) that hints at the Home Pet palette without fully breaking the neon theme
- Shows a large pet emoji (🐱) with a CSS breathing animation
- Headline: "Home Pet" with subtext: "A healing companion who lives with you. Feed, play, and care for your own pet — they'll be waiting when you come back."
- Links to `/home-pet` with a warm-styled "Meet Your Pet" button
- Constrained to `max-w-lg mx-auto` so it doesn't stretch full-width on desktop
- Only shows when `!searchQuery` (hidden during search)
- Uses `motion.div` with fade-in animation consistent with the rest of the page

### Files to modify

- `src/pages/Index.tsx` — Add the featured Home Pet card section 