

# AI Move Arc Animation for Backgammon

## Overview
When the AI makes a move, animate a pink "ghost" piece traveling in an arc path from the source point to the destination point, so the player can visually track what just happened.

## Approach

### 1. Track AI move coordinates
- When the AI executes a move (line ~198-204), store `{ from, to }` in a new `aiAnim` state before applying the state change.
- Use a ref-based lookup to map point indices to their DOM positions on the board using `useRef` on each point column.

### 2. SVG arc overlay
- Add an absolutely-positioned SVG overlay on top of the board container (`div` at line 422).
- When `aiAnim` is set, calculate start/end pixel coordinates from point refs, then render an SVG `<path>` with a quadratic Bezier curve (arc) and animate a circle along it using Framer Motion's `motion.circle` with `offsetPath`.

### 3. Implementation details

**New state:**
```typescript
const [aiAnim, setAiAnim] = useState<{from: number, to: number} | null>(null);
const pointRefs = useRef<Map<number, HTMLDivElement>>(new Map());
const boardRef = useRef<HTMLDivElement>(null);
```

**Point ref registration:** Each `renderPoint` call attaches a ref via callback: `ref={el => { if(el) pointRefs.current.set(pointIdx, el) }}`.

**AI move effect (line ~198):** Before `setGs`, capture `move.from` and `move.to`, set `aiAnim`, then after animation duration (~600ms), apply the actual state change and clear `aiAnim`.

**Arc rendering:** A `<motion.div>` absolutely positioned, animated along a CSS `offset-path` arc or via Framer Motion `animate` with custom x/y keyframes computing a parabolic arc between the two points. The piece fades in at start, travels the arc, then fades out at destination.

**Timing:** Arc animation ~500ms, then apply state change. Total AI move delay stays ~900ms (current) but split: 400ms pause + 500ms animation.

### 4. Files changed
- `src/components/games/BackgammonGame.tsx` — add refs, aiAnim state, arc overlay component, modify AI move effect timing

