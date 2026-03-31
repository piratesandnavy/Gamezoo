

# Add Locked "Mystery Action" Button to Pet Widget

## What
Add a 5th button to the pet care action row — a locked/mystery button with a lock icon. When tapped, it shows a dialog with a cryptic message hinting at future unlockable abilities.

## Changes

### `src/components/home-pet/PetStickerWidget.tsx`
- Add a 5th button after the 4 existing action buttons (Feed, Play, Bathe, Rest)
- Button shows a `Lock` icon (from lucide-react), styled with reduced opacity and a subtle "locked" aesthetic
- On tap, open a small dialog/modal with cryptic text: *"You will know when you or your pet has a new skill. Keep playing..."*
- Use existing `Dialog` component from `@/components/ui/dialog` for the prompt
- Button is always visible but styled distinctly (e.g., dashed border, muted colors)

### No other files changed
- No new sticker definitions needed yet
- No database changes

