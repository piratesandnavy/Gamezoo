

# Add Idle Personality Animations to Zoo Keeper Animals

## Concept
Each animal gets 2-3 signature idle behaviors that trigger periodically (every ~6-8 seconds, lasting ~2 seconds each). These are time-driven using the existing `t` parameter — no new state needed. A simple modular time window (`t % cycleDuration`) determines when each animation plays.

## Per-Animal Idle Animations (Wow Factor)

| Animal | Animation 1 | Animation 2 | Animation 3 |
|--------|------------|------------|------------|
| **Dog** | Head tilt + ear perk (curious look) | Scratches ear with hind leg | Pants rapidly with bouncing tongue |
| **Cat** | Licks paw then wipes face | Slow stretch (arches back, extends legs) | Lazy yawn showing tiny fangs |
| **Hamster** | Stuffs cheeks (puff out animation) | Spins in place (running wheel motion) | Washes face with both tiny paws |
| **Rabbit** | Rapid nose twitch burst | Thumps hind foot (warning stomp) | Alert ears-up freeze pose |
| **Frog** | Tongue shoots out to catch a fly (with animated fly) | Throat pouch inflates/deflates (ribbit) | Quick hop-in-place |
| **Lion** | Yawns showing fangs | Mane shake (particles scatter) | Slow regal head turn |
| **Panda** | Holds & chews bamboo stalk | Scratches belly lazily | Slow topple-and-sit (comedic) |
| **Penguin** | Waddle-walk in place | Happy wing flap burst | Belly slide pose |
| **Fox** | Pounce crouch → spring up | Tail curls around body (cozy) | Alert head snap (tracking prey) |
| **Dragon** | Smoke puffs drift from nostrils | Small flame burp (surprise) | Wing stretch + fold |

## Implementation

### Animation System (in `AnimalCanvas.tsx`)

Add a helper function that determines which idle animation is active:
```
function idlePhase(t: number, cycleSec: number, windowSec: number): number
  // Returns 0-1 progress through the animation window, or -1 if not in window
  // cycle = t % cycleSec; if cycle < windowSec return cycle/windowSec else -1
```

Each animal's `drawExtras` and `drawFace` will check `idlePhase()` to layer the personality animation on top of the existing rendering. Animations that involve new elements (the fly for frog, bamboo for panda) are drawn as simple shapes.

### Key Details
- Animations use different cycle offsets per animal so they don't all trigger simultaneously
- The fly for frog's tongue-catch is a small black dot that buzzes in a figure-8 path, then gets snagged
- Dragon smoke is 3-4 translucent gray circles that drift upward and fade
- Cat's paw-lick involves raising one front leg to the face and a small pink tongue arc
- Lion's mane shake scatters 5-6 small fur-colored particles
- All animations are purely visual — no game state changes

### File Changed
- **`src/components/games/zoo-keeper/AnimalCanvas.tsx`** — add `idlePhase` helper + idle animation code in each animal's `drawFace`/`drawExtras`/`drawBody` methods

