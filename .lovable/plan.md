# Glow Gammon — Full Rebuild Plan

## What's Wrong Now

The current implementation is a **toy**, not a game:

- Only 5 pieces per side (real backgammon has 15)
- 14 flat columns in a horizontal strip — no visual resemblance to a backgammon board
- No bar, no bearing off zone, no hitting/capturing, no doubles rule
- Dice sum is forced onto one piece — no choice of which die to use on which piece
- AI picks a random movable piece — zero strategy

---

## The Vision: "Neon Tavern"

A backgammon game that looks and feels like playing on a glowing wooden board in a cyberpunk bar. The board is the star.

```text
┌──────────────────────────────────┐
│  ▽  ▽  ▽  ▽  ▽  ▽ ║BAR║ ▽  ▽  ▽  ▽  ▽  ▽  │
│  12 11 10  9  8  7 ║   ║  6  5  4  3  2  1  │  ← AI home board
│                    ║   ║                     │
│                    ║   ║                     │
│  13 14 15 16 17 18 ║   ║ 19 20 21 22 23 24  │  ← Player home board
│  △  △  △  △  △  △ ║   ║ △  △  △  △  △  △  │
├──────────────────────────────────┤
│  [Die1] [Die2]    YOUR TURN     │  ← bearing off tray on right
└──────────────────────────────────┘
```

### Visual Identity

- **Board**: Dark walnut texture (CSS gradients), alternating neon-yellow and neon-purple triangular points drawn with CSS `clip-path` triangles
- **Pieces**: Stacked circles with subtle gradient + glow ring on selection, neon-cyan (player) vs neon-pink (AI)
- **Dice**: 3D-ish dice with dot pips, animated tumble on roll (framer-motion rotate + scale)
- **Bar**: Central divider with captured pieces displayed vertically
- **Bearing-off tray**: Side trays showing borne-off pieces as thin stacked bars

### What Makes It Unique in GameZoo

1. **Use each die separately** — tap a piece, then tap which die value to use. This is the core decision-making that makes backgammon strategic
2. **Doubles = 4 moves** — roll doubles, get four uses of that value
3. **Hitting** — land on a lone enemy piece, send it to the bar. Bar pieces must re-enter before any other move
4. **Bearing off** — once all 15 pieces are in your home board, start removing them
5. **Pip count overlay** — toggle to see your total pip count vs AI's (teaching tool)
6. **AI with basic strategy** — prioritizes hitting blots, making points (pairs), and racing when ahead

---

## Implementation Approach

### Game State

```typescript
type GameState = {
  points: number[][]; // 24 points, each an array of piece counts (+player, -AI)
  bar: [number, number]; // [player on bar, AI on bar]
  off: [number, number]; // [player borne off, AI borne off]
  dice: number[];        // remaining moves (2 normally, 4 on doubles)
  turn: "player" | "ai";
  selected: number | null; // selected point index
  validMoves: number[];    // valid destinations for selected piece
};
```

### Board Rendering

- CSS grid: 13 columns (6 + bar + 6) x 2 rows (top half / bottom half)
- Each point is a `clip-path: polygon()` triangle with pieces stacked from the edge
- When >5 pieces on a point, squeeze the pieces a bit to fit the stacking on the board 
- Responsive via `boardScale` pattern (transform: scale) capped at 2.5x
- Portrait mobile: board fills width, dice + controls below

### Core Logic (single file, ~400 lines)

- `getValidMoves(state, point, dieValue)` — returns legal destinations including bar re-entry and bearing off
- `applyMove(state, from, to, dieValue)` — returns new state, handles hitting
- `canBearOff(state, player)` — all 15 in home board check
- `aiTurn(state)` — greedy: prioritize hitting blots > making points > advancing furthest-back piece
- Doubles handling: dice array has 4 entries on doubles, each move consumes one

### Interaction Flow

1. Player taps "ROLL" → dice animate and land
2. Player taps a piece → valid destinations highlight (glow pulse)
3. Player taps destination → piece animates (framer-motion layoutId), die consumed
4. If moves remain, repeat. If no legal moves, turn passes automatically
5. AI turn: 900ms delay per move with visible piece animation

### Sound Design

- `playDiceRoll()` on roll
- `playMove()` on piece placement
- `playCapture()` on hitting a blot
- `playScore()` on bearing off a piece
- `playVictory()` / `playGameOver()` on game end

### Scoring

- Base 500 for a win
- +50 per piece borne off before AI
- +200 bonus for a gammon (AI has 0 off)
- +10 per hit landed during the game

### Files

- `src/components/games/BackgammonGame.tsx` — full rewrite, single file

### Platform Integration

- `useDifficulty` — Easy (AI random), Medium (greedy), Hard (greedy + blocking)
- `useSpaceStart` for keyboard start
- `GameOverScreen` with challenge button
- `DifficultyPicker` on start screen