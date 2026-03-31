

# Add Pixel Pet Game to Platform

## What It Is
A Tamagotchi-style virtual pet game rendered on a canvas with pixel art. The pet evolves through 6 stages (Egg → Baby → Child → Teen → Adult → Ghost), has hunger/fun stats that decay over time, generates poop that needs cleaning, and can die from neglect. Three actions: Feed, Play, Clean.

## Design Approach
Preserve the retro handheld device aesthetic (red device shell, green LCD screen, round buttons) but adapt colors to use the platform's dark theme palette. The game fits naturally as a standalone arcade entry.

### Visual Tweaks for Platform Consistency
- Swap the external red handheld shell for a dark card container matching the platform's game card style
- Keep the green LCD canvas and pixel rendering exactly as-is
- Style the three action buttons (Feed/Play/Clean) using the platform's button component with emoji labels
- Stat bars use platform's progress bar styling
- Add the standard start screen (large emoji, title, reward text) before gameplay begins

## Files to Create/Modify

### 1. `src/components/games/PixelPetGame.tsx` (NEW)
- Convert the HTML/JS game into a React component implementing `GameComponentProps`
- Canvas-based rendering loop via `requestAnimationFrame` (matching platform pattern)
- Three touch/click buttons for Feed, Play, Clean
- Score = pet age at death/game-end; duration tracked from start
- Standard start screen → gameplay → GameOverScreen flow
- Integrate `useSpaceStart`, `useScreenShake` hooks
- "Game over" triggers when pet becomes a ghost (stage 5) — score is the pet's age

### 2. `src/lib/games-data.ts`
- Add entry:
  ```
  id: "pixel-pet"
  title: "Pixel Pet"
  description: "Raise a pixel pet through 5 life stages. Feed, play, and clean to keep it alive!"
  genre: "Simulation"
  tier: "free"
  emoji: "🐾"
  ```

### 3. `src/pages/GamePage.tsx`
- Import `PixelPetGame` and add `"pixel-pet": PixelPetGame` to `GAME_COMPONENTS`

## Game Logic (ported from uploaded file)
- **Stats**: Hunger and Fun (0–100), decay every 3s tick (hunger -2, fun -1)
- **Poop**: Random chance each tick (15%), max 5. Cleaning resets to 0.
- **Evolution**: Age increments each tick. Stage changes at age 30/90/180/300.
- **Death**: When hunger hits 0 or poop reaches 5 (after egg stage), 10% chance per tick to die.
- **Score**: Pet's age when it dies or when player manually ends.
- **Speed**: Keep the 3-second tick interval for casual pacing. Canvas renders at 60fps for smooth animations.

