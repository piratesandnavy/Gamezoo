# Profile: Three-Tab Architecture

## Goal
Turn the long Profile page into a focused player hub while preserving every existing feature and action.

## Structure
- Keep the player identity banner, account actions, alerts, and core stats visible above the tabs.
- Add a sticky, mobile-friendly tab switcher with clear icons and active states:
  1. **Overview** — pet, recent games, and achievements.
  2. **Collection & Shop** — collectibles, owned shop items, and gem shop.
  3. **Duels & Quests** — quest log, active challenges, and invite rewards.
- Show active challenge count as a badge on the Duels tab.
- Ensure rescue shortcuts switch to the correct tab before scrolling to Pet or Challenges.

## UX Details
- Preserve current dialogs, purchases, claims, profile editing, leaderboard, and notification behavior.
- Keep each tab’s content mounted only when selected, reducing visual overload and page length.
- Use the existing neon arcade tokens and controls; no new visual theme.
- Maintain readable labels and 44px touch targets on mobile.

## Technical Notes
- Use the existing shared Tabs components with a controlled top-level profile tab.
- Keep the current nested Collection/Shop tabs inside the Collection & Shop section.
- Add a Profile architecture rule to `AGENTS.md` because this changes the page’s structural organization.
- Verify the three tabs, tab badges, rescue navigation, and mobile/desktop layouts in the signed-in preview.
