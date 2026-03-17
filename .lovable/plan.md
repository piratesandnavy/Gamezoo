## Plan: Pet Idle Solo Routines

Add a system where the pet performs calming idle animations — meditating, brewing tea, reading a book, or watching sunset — that cycle randomly and are influenced by time of day.

### Approach

**New state + timer in PetRoom.tsx:**

- Add a `useState<IdleRoutine | null>` for the current routine, where `IdleRoutine` is `'meditate' | 'brew-tea' | 'read' | 'watch-sunset'`.
- Add a `useEffect` with a `setInterval` (every 15-20 seconds) that picks a random routine from a time-weighted pool:
  - **Morning**: read (40%), brew-tea (40%), meditate (20%)
  - **Afternoon**: read (30%), brew-tea (20%), meditate (30%), watch-sunset (20%)
  - **Evening**: watch-sunset (50%), meditate (30%), brew-tea (20%)
  - **Night**: meditate (50%), read (30%), brew-tea (20%)
- Between routines, insert a 5-second `null` gap (pet just sits normally).
- Only activate when pet is not dormant/hibernating and no `activeItemAnim` is playing.

**Pet position shifts based on routine:**

Instead of always rendering the pet at `top: 34%, left: 50%`, shift the pet's position per routine:


| Routine        | Position                                                             | Visual cue                                         |
| -------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| `meditate`     | On the meditation cushion (right side, `bottom: 220px, right: 90px`) | Eyes closed emoji overlay + subtle float animation |
| `brew-tea`     | Near side table (right side, `bottom: 220px, right: 50px`)           | Steam particles increase, pet faces the tea cup    |
| `read`         | In the armchair (center, current position but slightly lower)        | Small "..." thought bubble                         |
| `watch-sunset` | Near window (upper area, `top: 38%, left: 42%`)                      | Only available evening/afternoon; pet faces window |


**Visual indicators per routine (small overlays near pet):**

- `meditate`: Three small concentric circles pulsing outward (CSS animation `pr-zen-pulse`), plus "🧘"  label
- `brew-tea`: Extra steam wisps near pet + "🍵" tiny label  
- `read`: Small "📖" with floating dots animation + "..." thought bubble
- `watch-sunset`: Warm glow overlay on pet + "🌅" tiny label

**New CSS keyframes** in `index.css`:

- `pr-zen-pulse`: concentric rings expanding and fading
- `pr-idle-float`: gentle 3px vertical bob (slower than existing animations)

**Files changed:**

- `src/components/home-pet/PetRoom.tsx` — idle routine state, timer, position logic, overlay indicators
- `src/index.css` — 2 new keyframes (`pr-zen-pulse`, `pr-idle-float`)