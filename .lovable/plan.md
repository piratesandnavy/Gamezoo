

## Parallax Daily Challenge — Tucked Behind Search Bar

### Concept
Move the Daily Challenge card so it sits directly below the search bar in the hero section, partially hidden/overlapped by the search bar initially. As the user scrolls, a parallax effect reveals it fully. On desktop, constrain its width to match the search bar (`max-w-md`).

### Implementation

**File: `src/pages/Index.tsx`**

1. **Move `<DailyChallenge />`** from its current standalone `<section>` (lines 350-355) to directly inside the hero section, right after the search bar `motion.div` (after line 319), still inside the hero `<section>`.

2. **Wrap it in a parallax container** using `framer-motion`'s `useScroll` + `useTransform`:
   - `translateY` starts at roughly `-20px` (tucked behind/under the search bar) and moves to `0` as the user scrolls past the hero.
   - Apply `max-w-md mx-auto` to match the search bar width on desktop.
   - Add a negative top margin (`-mt-3` or similar) so it visually overlaps/peeks from behind the search bar.

3. **Remove the old Daily Challenge section** (lines 350-355).

**File: `src/components/DailyChallenge.tsx`**
- No structural changes needed. The component is already a self-contained card. Just ensure it doesn't force full-width (it already uses `block rounded-xl` which respects parent width).

### Technical approach
```tsx
// In Index.tsx, inside the hero section after the search bar:
const { scrollY } = useScroll();
const dailyY = useTransform(scrollY, [0, 150], [0, 0]); // parallax range
const dailyOpacity = useTransform(scrollY, [0, 100], [0.6, 1]);

// After search bar motion.div:
{!searchQuery && (
  <motion.div
    style={{ y: dailyY, opacity: dailyOpacity }}
    className="max-w-md mx-auto w-full mt-2 relative z-0"
  >
    <DailyChallenge />
  </motion.div>
)}
```

The search bar gets a higher `z-index` so it visually sits on top, creating the "peeking out from behind" effect. As the user scrolls, the daily challenge gains full opacity and settles into view.

### Summary of changes
- **`src/pages/Index.tsx`** — Move DailyChallenge into hero section with parallax scroll transforms, constrain to `max-w-md` on desktop, remove old section

