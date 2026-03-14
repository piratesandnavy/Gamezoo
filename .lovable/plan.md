

# Zoo Keeper — Tamagotchi-Style Animal Care Game

## Concept
A virtual pet care game where players adopt a zoo animal, keep it alive and happy by managing 4 stats (Hunger, Cleanliness, Happiness, Energy), and earn points for sustained care. The game ends when any stat hits zero ("animal ran away"). This is the thematic soul of GameZoo — the reason it's called a zoo.

## Animals

**Free tier**: Dog 🐕, Cat 🐱, Hamster 🐹, Rabbit 🐰, Frog 🐸
**Pro tier (rare)**: Lion 🦁, Panda 🐼, Penguin 🐧, Fox 🦊, Dragon 🐉

Each animal has personality traits that modify decay rates (e.g. Dragon gets hungry 1.5x faster but stays happy longer). Pro animals have slower base decay — rewarding but still challenging.

## Core Loop

1. **Animal selection screen** → pick your animal (pro-locked ones show crown icon)
2. **Live simulation** → 4 stat bars decay in real-time, scaled by difficulty
3. **Care actions** (tap/click buttons):
   - **Feed** 🍖 — restores Hunger (+25), slight Energy cost (-5)
   - **Wash** 🛁 — restores Cleanliness (+30), costs Energy (-10)
   - **Play** 🎾 — restores Happiness (+20), costs Energy (-15), adds Hunger decay
   - **Sleep** 💤 — restores Energy (+40), but other stats keep decaying while sleeping (takes ~3s)
4. **Game Over** → any stat hits 0, animal "runs away"

## Scoring
- +1 point per second the animal is alive
- Bonus multiplier for keeping all stats above 50% (+1.5x) or 75% (+2x)
- Difficulty multiplier from DifficultyPicker (chill=0.7x decay, insane=1.6x decay)
- Final score = survival time × average multiplier

## Visual Design
- Canvas-based animal rendering: simple animated sprite (idle bounce, eating animation, sleeping ZZZs, sparkle after wash, ball-toss during play)
- 4 horizontal stat bars below the animal (color-coded: green→yellow→red as they deplete)
- 4 action buttons in a 2×2 grid below stats
- Danger pulse (screen shake + red glow) when any stat drops below 15%
- Particle effects on actions (bubbles for wash, food bits for feed, hearts for play, ZZZs for sleep)

## Platform Integration
- `DifficultyPicker` on start screen (scales decay speed)
- `DifficultyBadge` during play (auto-progression as survival time increases)
- `GameOverScreen` with score + session save via `useGameSession`
- `useScreenShake` for danger alerts
- Sound effects: `playCapture` on feed, `playPowerUp` on wash, `playCombo` for milestone survival times, `playDangerPulse` when stat critical, `playGameOver` on death

## Cooldown System
Each action has a short cooldown (2-3s) to prevent button-mashing. Displayed as a radial progress indicator on each button.

## Files to Create/Modify
1. **`src/components/games/ZooKeeperGame.tsx`** — new file, the full game component
2. **`src/lib/games-data.ts`** — add Zoo Keeper entry (id: `"zoo-keeper"`, genre: `"Simulation"`, tier: `"free"`)
3. **`src/pages/GamePage.tsx`** — import and register ZooKeeperGame in the component map

