
User wants the hero AI Builder slide to use the **exact same form UI** as `SuggestGameForm` (not the simplified version), just with less description text. The 3-layer stacking (input → cooking overlay → result overlay) stays.

## Plan

Update `HeroAIBuilderSlide` in `src/pages/Index.tsx` to mirror `SuggestGameForm`'s form interface:

### Layer 1 — Input form (match SuggestGameForm exactly)
Copy the same elements from `SuggestGameForm`:
- Same Textarea styling (neon border, placeholder, rows)
- Same **✨ BUILD** button with gradient + Pro badge
- Same **Spark** (twist) button next to input
- Same **"Suggest instead"** secondary action (or skip if too crowded)
- Trim only the surrounding description text — keep a single short tagline like "Tell our AI what to make"

### Layer 2 — Cooking overlay (keep as-is)
Absolute positioned over Layer 1 when `building === true`:
- "WE ARE COOKING..." headline
- Rotating status messages
- Pulsing wand + progress bar

### Layer 3 — Result overlay (keep in-place)
Absolute positioned over Layer 1 when `builtGame` exists:
- Game iframe preview (~240px tall)
- Title + emoji
- Challenge button + "Build another" reset

All three layers share the same fixed-height container (`min-h-[420px]`) so the carousel slide doesn't jump.

### Files to edit
- `src/pages/Index.tsx` — replace the simplified form markup inside `HeroAIBuilderSlide` with the full `SuggestGameForm`-style form (input + Spark + Build + Pro badge), keep the existing 3-layer animation logic and state.

No changes to `SuggestGameForm.tsx` itself, no edge function changes, no other files.
