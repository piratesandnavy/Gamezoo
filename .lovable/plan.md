## Plan: Fix Chinese Banner Text + Integrate HTML Apartment Art into PetRoom

### Item 1: Fix Chinese Banner Pill Text (Trivial)

**File:** `src/pages/Index.tsx` line 48

Change `"異 世 界 遊 戲 檔 案"` to `"異   世   界   遊   戲   檔   案"` (wider spacing using three spaces between each character) and English message to "Web's Weirdest Games".

---

### Item 2: Integrate HTML Apartment Art into PetRoom

The uploaded HTML files are richly detailed pure-CSS/HTML scenes for 3 time-of-day states (afternoon/daytime, sunset/evening, night). They contain: a detailed window with city skyline, curtains with wave animation, string lights with glow, bookshelf with books and collectibles (arcade cabinet, trophy, potion, diamond, snow globe), meditation cushion with open book and incense, a purple armchair with throw blanket, side table with candle flame and steaming tea, tall floor plant with swaying leaves, "GAME ZONE" neon sign, dust motes, sunbeams/moonbeams, and an oval rug. Each time-of-day shifts all colors — walls, floor, sky, furniture tones, lighting effects.

**Approach: Convert to React components with time-of-day theming**

The current `PetRoom.tsx` is a simplified version of this scene. The plan is to rebuild it as a faithful React/JSX translation of these HTML files, using a `TIME_PALETTE` config to drive all the color variations per time-of-day.

**Architecture:**

```text
PetRoom.tsx
├── ApartmentScene (the full room)
│   ├── Wall (background + ambient light radials)
│   ├── LightBeam (sunbeam / moonbeam / sunset wash)
│   ├── DustMotes (6 floating particles)
│   ├── StringLights (SVG path + 6 bulbs with glow)
│   ├── NeonSign ("GAME ZONE" with flicker animation)
│   ├── Window (sky + city + bars + curtains + sill items)
│   ├── Bookshelf (3 shelves: books, collectibles, snow globe)
│   ├── RightShelf (ghost, star, scroll + mountain art print)
│   ├── Armchair (with tufting + throw blanket)
│   ├── SideTable (candle with flame + tea with steam)
│   ├── FloorPlant (pot + 5 swaying leaves)
│   ├── MeditationCorner (cushion + open book + incense)
│   ├── Rug (oval, layered borders)
│   ├── Floor (hardwood planks + light reflection)
│   └── WallShadows
├── Pet overlay (PetAvatar positioned on the rug/armchair)
├── ItemAnimation overlay (food/bath/sleep/play)
├── StatRings (bottom)
└── Stage badge + Pet name
```

**Time-of-day color system:**

Instead of duplicating all JSX 3 times, define a `TIME_PALETTE` object with 4 entries (morning, afternoon, evening, night) containing ~30 color tokens extracted from the HTML files:

- `wall`, `wallGlow1`, `wallGlow2`
- `floor` (repeating gradient stops), `floorGlow`
- `skyLayers` (array of gradient stops)
- `buildingColors`, `windowLitColor`, `streetColor`
- `sunOrMoon` (position, size, color, glow)
- `curtainBase`, `frameColor`, `sillColor`
- `bookColors` (same structure, darkened by multiplier at night)
- `armchairBase`, `armchairInner`, `blanketColor`
- `neonOpacity`, `bulbIntensity`
- `rugColor`, `cushionColor`
- `candleGlowIntensity`, `steamOpacity`
- `plantLeafColor`, `plantHighlight`
- `dustMoteColor`, `lightBeamOpacity`
- `printPalette` (mountain art colors per time)

Each sub-component reads from this palette. This keeps a single JSX tree that re-colors dynamically.

**CSS keyframe animations** (`@keyframes`) will be added to `src/index.css` or a dedicated `pet-room.css`:

- `sway` (plant leaves, star)
- `flame` (candle)
- `steam` (tea, incense)
- `cloudmove` (daytime clouds)
- `bulbpulse` / `bulbglow` / `bulbnight` (string lights per time)
- `neonflicker` (GAME ZONE sign)
- `mote` (dust particles)
- `pagefloat` (open book)
- `curtainwave` (curtains)
- `citywin` (night building windows flicker)
- `moonpulse`, `twinkle` (night sky)
- `sunglow` (sun)
- `float` (diamond collectible)
- `screenflicker` (arcade screen at night)
- `incensesmoke` (night incense)

**Pet placement:** The pet emoji/avatar sits in the armchair area or on the rug, positioned absolutely. During dormant state, it sits greyed out on the cushion. During active states, it's on the armchair or rug center.

**What stays from current PetRoom:** StatRings, ItemAnimation, DormantView, HibernationView logic, stage badge, pet name label. These overlay the new scene.

**Responsive scaling:** The HTML uses fixed `px` dimensions at 640px height. In React, wrap everything in a container with `aspect-ratio: 16/10` and use CSS `transform: scale()` based on container width to maintain proportions. The reference width is ~700px.

**File changes:**

- `src/components/home-pet/PetRoom.tsx` — complete rewrite with the new scene components
- `src/index.css` — add `@keyframes` for all animations (scoped under `.pet-room`)

**Estimated size:** PetRoom.tsx will be ~800-1000 lines (the HTML files are 450-607 lines each; combining into one parameterized React component with palette switching is more compact than 3 separate versions).