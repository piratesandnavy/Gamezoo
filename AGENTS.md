# Project Architecture Rules

- Keep `CompanionStage` responsive in one component: mobile uses a pet-first vertical card while `md` and above retain the two-column banner, preventing duplicated pet state and behavior.
- Award duel-victory rewards only through `src/lib/duel-rewards.ts` (`awardDuelWinRewards`), so winner XP and pet progression stay consistent across challenge flows.
