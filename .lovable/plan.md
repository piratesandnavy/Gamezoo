

## Plan: Hide scrollbars globally as a design principle

### Problem
The admin dashboard tabs (and several other scrollable areas) show visible scrollbars. The project already has a `.scrollbar-hide` utility class defined in `index.css`, and it's used in some places (Index, Profile, GamePage) but not consistently.

### Changes

1. **`src/pages/AdminDashboard.tsx`** — Add `scrollbar-hide` class to the TabsList alongside existing `overflow-x-auto`

2. **Apply `scrollbar-hide` to other visible-scrollbar areas** for consistency:
   - `src/components/GemShop.tsx` — category tabs
   - `src/components/vip/LegendaryRewardsShop.tsx` — rewards scroll
   - `src/components/home-pet/PetStickerWidget.tsx` — stickers scroll
   - `src/components/ChallengeButton.tsx` — modal content
   - `src/components/GamePickerModal.tsx` — game grid
   - `src/pages/ChallengePage.tsx` — attempts list
   - `src/components/games/ShadowQuestGame.tsx` — log area

All changes are single-class additions (`scrollbar-hide`) to existing elements that already have `overflow-*-auto`.

