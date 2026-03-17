

## Plan: Pet Share Card

Create a new `PetShareCard` component that renders a styled 9:16 card capturing the pet's apartment scene, stats, and identity — shareable via native share or clipboard.

### Approach

**New component: `src/components/home-pet/PetShareCard.tsx`**

A modal overlay triggered by a share button in the PetRoom header. The card renders a 9:16 aspect ratio (360×640px) containing:

1. **Mini apartment scene** — a simplified, static snapshot of the current time-of-day room (wall + window + sky + floor + key furniture silhouettes using the same `TimePalette` colors). No animations. Rendered as a styled div, not a canvas.

2. **Pet identity overlay** — centered pet emoji (large), pet name below, stage badge, and dominant mood.

3. **Stat bars** — four horizontal mini bars (nourishment, happiness, cleanliness, rest) with emoji labels and fill percentages.

4. **Footer** — "gamezoo.lovable.app" branding + rarity badge.

**Sharing mechanism:**
- Use `html2canvas` (already common pattern) or the simpler approach: render the card as a styled div, use `navigator.share()` with text fallback, and `navigator.clipboard` for copy link.
- For actual image sharing: use a hidden canvas approach — draw the card div to canvas via `html-to-image` (lightweight, ~4KB). Add as a dependency.
- Fallback: native share with text-only (pet name, stage, mood, link).

**Integration:**
- Add a small share icon button in the PetRoom top-right (next to stage badge area) or in `HomePet.tsx` header bar.
- Clicking opens the `PetShareCard` modal with the rendered card + "Share" and "Copy Link" buttons.

**Files changed:**
- `src/components/home-pet/PetShareCard.tsx` — new component (~200 lines)
- `src/components/home-pet/PetRoom.tsx` — export `getTimeOfDay` and `PALETTES` so the share card can reuse them
- `src/pages/HomePet.tsx` — add share button + modal state
- `package.json` — add `html-to-image` dependency

