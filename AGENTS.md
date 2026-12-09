# Project Architecture Rules

- Derive postcard scenes and cosmetic stamp editions from immutable postcard IDs in `postcard-scenes.ts`; render authored canvas dioramas with the pet sprite and query the existing owner-scoped postcard archive, so read/rescued souvenirs persist without a parallel reward economy.

- Keep the development component tagger's `jsxSource` ref instrumentation disabled on React 18, because it injects unsupported refs into ordinary function components; preserve the other tagger features and the route metadata provider.

- Use `DuelLadder` and its shared query cache for the profile tab and all avatar ranking dialogs; derive tier progress from `duel-rank.ts` and launch link-based duels through the existing game picker so ratings and challenge behavior stay consistent.

- Keep CompanionStage in one responsive component: pet-first on mobile, two columns from md; never duplicate pet state.
- Credit duel-victory XP/pet progress only in the `resolve_challenge` DB function (UI announces via `src/lib/duel-rewards.ts`), so whichever player wins gets it even if they did not submit last.
- Keep Profile organized as one persistent identity/stats header plus three controlled tabs; synchronize route search/hash changes through useProfileNavigation so same-page deep links switch tabs and scroll after sign-in.
- Game roster lanes live in `src/lib/games-data.ts` (DUEL_READY_IDS / VAULTED_IDS / ORIGINAL_IDS derive isDuelReady, isSolo, status, isOriginal); duel pickers use only DUEL_READY_GAMES and discovery excludes vaulted games, so curation is changed in one place.
- Duel-loss wounds are written only by `resolve_challenge` (mutation_traits.wounded); triage heals + rolls Dragon DNA client-side in `MutationReveal` via PET_TRIAGE_EVENT, so both duel paths share one reveal.
- Duel Elo (`home_pets.duel_rating`, K=32) changes only in `resolve_challenge`; tiers mirrored in `duel_rank_tier` SQL and `src/lib/duel-rank.ts`, so ladder rank can't be client-forged.
- Dragon trait gameplay buffs come only from `src/lib/dragon-buffs.ts` (cached DNA progress), so every game reads one source of truth for thresholds.
- An ascended pet stage shows either the original pet or the standalone Celestial Wyrm, selected by a persistent top-right stage toggle, so the two forms never share or overflow the pedestal.
- Duel chat lives in `duel_messages` (participant-only RLS via `is_duel_participant`, realtime) and renders only through `src/components/DuelChat.tsx`, so the challenge page and in-game banner share one chat.
- Count a pet care streak once per local calendar day through `useHomePet`; seven consecutive care days promote Playful to Bonded, keeping progression and celebration state unified.
- GamePage wraps gameplay in `GameResultBoundary`: games with authored `GameOverScreen` retain local retries; legacy and community games get the same screen after their finish callback, without duplicate saves. Classify presentation through `game-result.ts` with explicit outcomes or legacy win flags, leaving unspecified score endings neutral. Compare records using the pre-insert best returned by `useGameSession`; keep hatch/rescue details below persistent next actions. Paid consumables require working behavior, preventing no-op charges.
- Ascended pets: the stage dragon toggle (`gz_pet_form_<id>`) also drives gameplay; `isDragonFormActive` in `src/lib/pet-sprite.ts` + `drawMiniDragon` in `src/lib/dragon-sprite.ts` are the only path for games to swap the pet for the dragon, so the form choice stays consistent.
- Build action games on a requestAnimationFrame canvas with ref-held simulation state and authored formations; reserve React state for HUD/results, keeping controls responsive and deterministic.
- Backgammon move choices come from full-turn sequence evaluation, enforcing maximum dice usage and the higher-die rule rather than validating each die in isolation.
- Route all game undo/redo controls through `ProHistoryButton`, so free players consistently see a lock and open Plans while Pro/Ultra players retain history actions.
- Rhythm runners use authored beat maps, elapsed-time scoring, and buffered input, never random obstacle timing.
- Duel difficulty lives on `challenges.difficulty`, stamped by `createChallenge` from `src/lib/duel-difficulty.ts` (last-picked level); games read it via the active challenge to lock their picker, and winners escalate one tier from ResolutionCard, so duel scores always compare at the same difficulty.
- Pocket Zoo visitor snacks/tips go only through the tip_exhibit_pet / collect_exhibit_tips DB functions (caps enforced server-side), so tip economy limits can't be bypassed client-side.

- Persist returning-player hatch assignments in `hatch_trials`; naming does not prove awakening, so named dormant pets remain eligible; awaken through `complete_hatch_trial` only after the saved session matches the assigned game, difficulty, and goal, keeping retries stable and gem charges atomic.

- Prestige Breeds: prestige.ts includes them in ALL_ANIMALS, never rarity pools; only adopt_prestige_breed grants them, enforcing tiers.

- Link-entry context uses ChallengeRunProvider. Mount the countdown inside game Suspense before invoking the existing start path. Practice uses record_challenge_attempt; wagers require explicit acceptance and retain authoritative settlement.
- Rule 1 play DNA (+1%/qualifying run, 3/day, ceiling 40%) lives only in `src/lib/play-dna.ts`, credited from useGameSession for accounts and guests, so duels/triage stay the main path to wings and the Wyrm.

- Economy writes are server-authoritative: plan fields and gem increases on `profiles` change only through SECURITY DEFINER functions or the service role (guard triggers reject direct client writes; direct spends remain allowed). Duel creation/settlement, store purchases, referral/suggestion/bug rewards go through their RPCs (`create_challenge`, `purchase_store_item`, `claim_*`), so new reward or purchase flows must add an RPC rather than a client `profiles`/`user_purchases` write.
- `send-daily-reminder` accepts only the managed schedule via `_shared/cron-auth.ts`; AI edge functions (`spark-idea`, `generate-quiz`) require a signed-in user, so guests fall back to static content.
- Collectible cards are granted only by SECURITY DEFINER functions (`grant_collectible` reads rarity from the private `collectible_catalog`; clients have no INSERT), and `guard_home_pet_rarity` copies a pet's rarity from its card, so new card rewards add a source there instead of a client insert.
