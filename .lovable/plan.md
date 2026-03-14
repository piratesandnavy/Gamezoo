

# Upgrade Zoo Keeper Animal Visuals

## Problem
All 10 animals are drawn as simple ellipses with eyes stuck on — a Dog is indistinguishable from a Hamster with different colors. There are no legs, paws, snouts, proper ears, or anatomically distinct silhouettes. This looks "programmer art" and won't hold up as a product.

## Approach
Rewrite every animal's `drawBody`, `drawFace`, and `drawExtras` functions in the `VISUALS` record to produce detailed, characteristic silhouettes. Each animal will get:

1. **Distinct body shape** — not just an ellipse. Dogs get a proper torso + haunches, cats get a sleek body, frogs get a wide squat shape, dragons get a muscular build, etc.
2. **Legs and paws/feet** — 4 visible limbs (or 2 for penguins/frogs) with subtle idle animation (weight shift, paw lift)
3. **Proper head shape** — snouts (dog, fox, lion), flat face (cat, hamster, panda), beak (penguin), wide head (frog, dragon)
4. **Shading and depth** — use radial gradients on bodies instead of flat fills, add a highlight arc on the head, subtle belly shadow
5. **Signature details** — dog's tongue, cat's curled tail, hamster's round body proportions, rabbit's cotton tail, frog's webbed toes, lion's distinct muzzle, panda's arm patches, penguin's belly patch, fox's white-tipped tail, dragon's scales texture

## Per-Animal Upgrade Summary

| Animal | Key Visual Additions |
|--------|---------------------|
| Dog | Snout with nose, floppy tongue, 4 legs with paws, wagging tail with fur detail |
| Cat | Sleek elongated body, proper whisker pads, 4 legs, curled S-tail, pointed ear tufts |
| Hamster | Stubby round body (wider than tall), tiny paws, puffy cheeks with fill gradient, nub tail |
| Rabbit | Oval head with proper snout, long upright ears with pink inner, cotton ball tail, big hind legs |
| Frog | Wide flat body, bulging eye stalks, wide grinning mouth, visible front/back legs with webbed toes |
| Lion | Layered gradient mane, proper snout/muzzle, 4 muscular legs, tail with tuft |
| Panda | Distinct black arm patches, round body, proper black/white contrast areas, stubby legs |
| Penguin | Oval upright body, proper wing flippers at sides, orange feet, white belly patch with clean boundary |
| Fox | Pointed snout, large triangular ears, bushy multi-tone tail, 4 slender legs |
| Dragon | Armored belly scales, bat-like wings with membrane detail, horns, spiky back ridge, thick tail |

## Implementation

### File: `src/components/games/zoo-keeper/AnimalCanvas.tsx`

**New helpers:**
- `gradientFill(ctx, cx, cy, r, innerColor, outerColor)` — radial gradient shortcut for body shading
- `drawLeg(ctx, x, y, length, pawR, color, t, phase)` — reusable limb with idle sway
- `drawSnout(ctx, cx, cy, r, width, color, noseColor)` — reusable muzzle shape

**Rewrite each entry in `VISUALS`:**
- `drawBody` — replace single-ellipse bodies with multi-part anatomies (head, torso, limbs) using gradients
- `drawFace` — add species-appropriate features (snouts, whisker pads, beak shapes) instead of generic circle eyes
- `drawExtras` — enhance existing extras (ears, tails, wings) with more geometry and animated detail

**Keep unchanged:**
- All shared helpers (`drawEyes`, `drawMouth`, `drawCheeks`) — still used but supplemented
- Evolution system (`drawEvolutionPatterns`, `drawEvolutionExtras`, `drawGlowOutline`)
- Accessory system, particle system, day/night background
- Component interface and props

### Scope
This is a visual-only change. No game logic, no new files, no database changes. Single file edit to `AnimalCanvas.tsx`, rewriting the 10 animal definitions in the `VISUALS` record (~450 lines replaced with ~800 lines of richer drawing code).

