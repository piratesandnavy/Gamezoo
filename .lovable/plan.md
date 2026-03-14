

# Animal Evolution System

## Concept
Animals visually evolve through 3 stages based on score thresholds, gaining more elaborate visual details at each level. A brief "evolution" animation plays on transition.

## Evolution Stages

| Stage | Score | Visual Changes |
|-------|-------|---------------|
| Baby (default) | 0+ | Current animal appearance (smaller body) |
| Teen | 60+ | Larger body, added markings/patterns, sparkle outline |
| Adult | 180+ | Full size, unique features per animal (e.g. Dog gets bandana, Dragon gets fire aura, Lion gets full mane, Cat gets stripes, Panda gets bamboo) |

## Implementation

### 1. AnimalCanvas.tsx
- Add `evolutionStage: 0 | 1 | 2` prop
- Scale body radius: stage 0 = `r * 0.8`, stage 1 = `r * 0.9`, stage 2 = `r * 1.0`
- Stage 1: Add subtle pattern overlay (spots/stripes drawn procedurally), slightly thicker features, faint glow outline
- Stage 2: Per-animal unique extras (drawn in a new `drawEvolutionExtras` function per VISUAL entry), golden sparkle aura
- Evolution flash: when stage changes, spawn a burst of star particles and briefly scale up

### 2. ZooKeeperGame.tsx
- Derive `evolutionStage` from score: `score < 60 ? 0 : score < 180 ? 1 : 2`
- Track `prevStage` ref to detect transitions — on change, play `playLevelUp()` sound and trigger a toast ("Your {animal} evolved!")
- Pass `evolutionStage` prop to `<AnimalCanvas />`
- Show evolution stage indicator in the play screen header (e.g. ★, ★★, ★★★)

### Files Modified
1. **`src/components/games/zoo-keeper/AnimalCanvas.tsx`** — add `evolutionStage` prop, scale body by stage, add `drawEvolutionExtras` per animal, star particle burst on evolution
2. **`src/components/games/ZooKeeperGame.tsx`** — compute stage from score, detect transitions, pass prop, show stage indicator

