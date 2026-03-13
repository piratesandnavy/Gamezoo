

## Rethinking Game Scaling: A Unified Approach

### The Problem

You have **80+ games** across **3 scaling patterns** and **4 viewports**. Every time you fix one combination, another breaks. This is because each game makes its own sizing decisions independently, and GamePage doesn't give them consistent constraints.

### Current Chaos

| Pattern | Games | How it sizes | Problem |
|---------|-------|-------------|---------|
| `max-w-[375px]` canvas | ~13 | Caps width at 375px regardless of container | Too small on desktop/tablet |
| `boardScale` transform | ~8 | Measures container, applies CSS `scale()` | Works well, but no upper bound on large screens |
| DOM grid (Sudoku, Chess, etc.) | ~15 | `width: 100%` with aspect-ratio | Decent, but inconsistent with canvas games |
| Fully custom (PushTheRock, etc.) | ~5+ | Own maxWidth logic | Each is different |

And **controls** are handled two ways: inline below the game board, or portaled to the Tesla sidebar via `controlsPortalRef`. Only ~14 games use the portal. The rest have controls baked into their render, which means in Tesla mode those controls are tiny inside the game card.

### Recommended Architecture

**Core principle: GamePage owns sizing. Games fill their container.**

```text
┌─────────────────────────────────────────┐
│ GamePage                                │
│  ┌──────────────────────────────────┐   │
│  │ Game Container (constrained)     │   │
│  │  - max-width based on viewport   │   │
│  │  - height: fill remaining space  │   │
│  │  ┌────────────────────────────┐  │   │
│  │  │ Game Component             │  │   │
│  │  │  - w-full h-full           │  │   │
│  │  │  - aspect-ratio preserved  │  │   │
│  │  │  - NO max-w caps           │  │   │
│  │  └────────────────────────────┘  │   │
│  │  ┌────────────────────────────┐  │   │
│  │  │ Controls (always here)     │  │   │
│  │  └────────────────────────────┘  │   │
│  └──────────────────────────────────┘   │
│  Share / Bug Report                     │
└─────────────────────────────────────────┘
```

### The Plan

#### 1. Controls: Keep them inside the game card, always

**Decision:** On-screen controls (D-pads, buttons) should live **inside the game card**, below the game board, in all modes including Tesla. Remove the portal pattern.

**Why:**
- Controls are part of gameplay -- separating them from the board creates disconnect
- On mobile, portaled controls would end up off-screen or require scrolling
- Simplifies the architecture (no `controlsPortalRef` prop needed)
- In Tesla mode, the game card is already large -- controls below the board inside the card work fine

**What changes:** Remove `controlsPortalRef` from `GameComponentProps`. Remove the portal target div from the Tesla sidebar. The ~14 games using `createPortal` revert to always rendering controls inline.

#### 2. GamePage: Provide a consistent, height-aware container

Replace the current sizing logic with a single responsive container that:
- Fills available viewport height (minus header/stats)
- Has responsive max-width: `max-w-lg` on mobile, `max-w-3xl` on tablet, `max-w-5xl` on desktop
- Passes its dimensions to game components via the flex chain

```text
Mobile (<768px):   max-w-lg  (~512px, minus padding ~480px usable)
Tablet (768-1024): max-w-3xl (~768px)
Desktop (>1024):   max-w-5xl (~1024px)  
Tesla:             100vh, aspect-square (unchanged)
```

The game card itself: `flex-1 min-h-0` with no `min-h-[calc(...)]` -- let it naturally fill via flex.

#### 3. Game components: Two standardized patterns

**Pattern A -- Canvas games (replace `max-w-[375px]`):**
Canvas renders at fixed internal resolution (e.g., 300x500) but CSS sizes to `w-full` with `max-h-[70vh]` and `aspect-ratio` from the internal W/H. The canvas fills width on mobile, fills height on desktop, and never distorts.

```tsx
<canvas 
  ref={canvasRef} 
  width={W} height={H} 
  className="rounded-lg border border-border w-full max-h-[70vh] object-contain"
  style={{ aspectRatio: `${W}/${H}` }} 
/>
```

**Pattern B -- boardScale games (add upper bound):**
Keep the `boardScale` approach but cap it: `Math.min(cw / W, ch / H, 2.5)` so games don't become comically large on 27" monitors.

#### 4. Implementation phases

**Phase 1 (GamePage + controls):**
- Update GamePage container responsive classes
- Remove `controlsPortalRef` from props and Tesla sidebar
- Update ~14 games to remove `createPortal` usage, always render controls inline

**Phase 2 (Canvas games):**
- Update ~13 games with `max-w-[375px]` / `max-w-[400px]` to use the Pattern A approach
- Update ~8 boardScale games to cap scale at 2.5

### Answering your questions

**Why does optimizing for fullscreen break mobile?** Because fullscreen uses `100vh` with `aspect-square` (fixed viewport units), while normal mode uses flow-based flex sizing. They're independent code paths. The fix is making normal mode also use flex-fill-height, which this plan does.

**Should controls be inside or outside the game card?** Inside. They're part of the game. Putting them outside (in sidebar or below share/bug buttons) creates spatial disconnect and mobile layout problems.

