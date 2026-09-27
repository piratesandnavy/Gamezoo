# Project Architecture Rules

- Keep `CompanionStage` responsive in one component: mobile uses a pet-first vertical card while `md` and above retain the two-column banner, preventing duplicated pet state and behavior.
- Credit duel-victory XP/pet progress only in the `resolve_challenge` DB function (UI announces via `src/lib/duel-rewards.ts`), so whichever player wins gets it even if they did not submit last.
- Keep Profile organized as one persistent identity/stats header plus three controlled tabs: Overview, Collection & Shop, and Duels & Quests, so the player hub stays scannable without losing feature state.
