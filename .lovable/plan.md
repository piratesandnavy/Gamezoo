

## Bring External Games Into GameZoo

### Summary
Rebuild 5 external games as native GameZoo components and remove 3 others from the catalog entirely.

### Games to Rebuild Natively
1. **Life Lottery** — Luck-based button press. Each click reveals a random fate (win gems, lose points, jackpot, etc.). Simple state machine with animated reveals.
2. **Rich or Dead** — Risk/reward tap loop. Each tap has a chance to earn virtual currency or "kill" you (game over). Escalating tension with streak tracking.
3. **The Infinite Button** — Idle clicker. A single button with a massive click counter, milestone unlocks, and visual/audio surprises at thresholds.
4. **Dot Connect** — Puzzle game. Grid of dots; draw lines to form patterns/shapes. Level-based with increasing complexity.
5. **SudoFlow** — Sudoku with 4 difficulty levels. Note: there's already an internal `SudokuGame.tsx` — we'll check if it can replace this or needs enhancement.

### Games to Remove
- Global Push
- Don't Blink
- The Town

### Technical Approach

**For each rebuilt game:**
- Create `src/components/games/<GameName>.tsx`
- Follow platform standards: `GameOverScreen`, `DifficultyPicker` (where applicable), `useScreenShake`, `useSpaceStart`
- Standard start screen with large emoji, title, reward summary
- Remove `externalUrl` from the game entry in `games-data.ts`
- Wire into `GamePage.tsx` lazy-load map

**For removed games:**
- Delete entries from the `GAMES` array in `games-data.ts`

**SudoFlow special case:**
- Check if existing `SudokuGame.tsx` already covers SudoFlow's feature set (4 difficulty levels, smooth UX). If so, just remove the external entry and keep the internal one. If not, enhance the existing component.

### File Changes
| Action | File |
|--------|------|
| Edit | `src/lib/games-data.ts` — remove 3 external entries, convert 5 to internal |
| Create | `src/components/games/LifeLotteryGame.tsx` |
| Create | `src/components/games/RichOrDeadGame.tsx` |
| Create | `src/components/games/InfiniteButtonGame.tsx` |
| Create | `src/components/games/DotConnectGame.tsx` |
| Review | `src/components/games/SudokuGame.tsx` — enhance or reuse for SudoFlow |
| Edit | `src/pages/GamePage.tsx` — add lazy imports for new games |

### Implementation Order
1. Clean up `games-data.ts` (remove 3, convert 5)
2. Build simpler games first: Life Lottery → Rich or Dead → Infinite Button
3. Build puzzle games: Dot Connect → SudoFlow enhancement
4. Wire all into GamePage

