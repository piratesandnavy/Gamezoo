# Project Architecture Rules

- Keep `CompanionStage` responsive in one component: mobile uses a pet-first vertical card while `md` and above retain the two-column banner, preventing duplicated pet state and behavior.
- Credit duel-victory XP/pet progress only in the `resolve_challenge` DB function (UI announces via `src/lib/duel-rewards.ts`), so whichever player wins gets it even if they did not submit last.
- Keep Profile organized as one persistent identity/stats header plus three controlled tabs: Overview, Collection & Shop, and Duels & Quests, so the player hub stays scannable without losing feature state.
- Game roster lanes live in `src/lib/games-data.ts` (DUEL_READY_IDS / VAULTED_IDS / ORIGINAL_IDS derive isDuelReady, isSolo, status, isOriginal); duel pickers use only DUEL_READY_GAMES and discovery excludes vaulted games, so curation is changed in one place.
- Duel-loss wounds are written only by `resolve_challenge` (mutation_traits.wounded); triage heals + rolls Dragon DNA client-side in `MutationReveal` via PET_TRIAGE_EVENT, so both duel paths share one reveal.
