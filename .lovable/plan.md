

## Plan: Fix CTA card spacing, clipping, and parallax physics

### Problems identified
1. **Too much gap** between Daily Challenge and CTA card — the `-mt-8` negative margin plus the `ctaY` moving from 0→50 creates an awkward gap
2. **CTA card clipped** by elements below — it needs bottom margin/padding so it doesn't get masked by the next section
3. **Unnatural parallax** — both cards animate independently with different scroll ranges, creating a disconnected feel

### Approach: Coupled spring-like parallax

Instead of two independent scroll ranges, tie both cards to the same scroll progress but with a slight offset — like two cards on the same rail, with the CTA card lagging behind. This creates a natural "stacked deck" feel.

### Changes to `src/pages/Index.tsx`

**1. Update motion transforms (line 382-385)**

```tsx
const dailyY = useTransform(scrollY, [0, 150], [-20, 0]);
const dailyOpacity = useTransform(scrollY, [0, 120], [0.5, 1]);
// CTA starts tucked behind (-24px up) and slides to its natural position (20px gap)
const ctaY = useTransform(scrollY, [0, 200], [-20, 8]);
const ctaOpacity = useTransform(scrollY, [30, 150], [0.2, 1]);
```

Key physics change: CTA now starts at `-20` (tucked up behind daily card) and eases to `8` (slight downward settle). Same scroll origin as Daily but slower range (0→200 vs 0→150), creating a natural lag.

**2. Fix spacing on CTA wrapper (line 649)**

Change `-mt-8` to `-mt-4` to reduce the gap between cards by half.

**3. Add bottom margin to CTA container (line 649)**

Add `mb-4` so the CTA card has breathing room and isn't clipped by the TOP 10 CHARTS section below.

**4. Final class for CTA motion.div:**
```tsx
className="max-w-md mx-auto w-full -mt-4 mb-4 relative z-0"
```

### Files to edit
- `src/pages/Index.tsx` — lines 384-385 (transforms) and line 649 (classes)

