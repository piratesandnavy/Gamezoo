

# Spark Button — AI Twist Injector for Game Ideas

## What it does
Replace the RefreshCw (clear) button at the bottom-right of the textarea with a Sparkles icon that calls AI to inject a fun twist into the current game idea. Each subsequent press elevates the idea further. Free users get 1 press, then see an upgrade prompt.

## Technical details

**File: `src/components/SuggestGameForm.tsx`**

1. **Replace icon import**: Swap `RefreshCw` for `Sparkles` from lucide-react.

2. **Add state**: `sparkCount` (number, starts at 0), `sparking` (boolean for loading).

3. **Replace the clear button** (lines 312-319) with a Spark button:
   - Icon: `Sparkles` with a glow animation when sparking
   - Disabled when `idea` is empty or `sparking` is true
   - On click: calls the AI to twist the idea

4. **On click logic** (`handleSpark`):
   - If `idea.trim().length < 5`, toast "Write a game idea first"
   - If `!isPro && sparkCount >= 1`, toast upgrade prompt with link to `/subscribe`
   - Otherwise: set `sparking = true`, call the Lovable AI gateway (Gemini Flash) via the existing edge function pattern or inline `supabase.functions.invoke` with a short system prompt like:
     > "You are a game designer. Take this game idea and add ONE fun, surprising twist. Keep the original concept but elevate it. Return ONLY the improved idea text, nothing else."
   - On success: replace `idea` with the AI response, increment `sparkCount`
   - On failure: toast error

5. **Edge function**: Create `supabase/functions/spark-idea/index.ts` — a lightweight function that takes `{ idea: string, iteration: number }`, calls Lovable AI with a prompt that considers the iteration count (higher = wilder twists), and returns `{ idea: string }`.

6. **Visual feedback**: While sparking, the Sparkles icon animates with `animate-spin`. After success, brief yellow glow on the textarea border.

7. **Reset**: `sparkCount` resets when the user manually clears or submits the idea.

## Files to create/edit
- `src/components/SuggestGameForm.tsx` — New spark button, state, and handler
- `supabase/functions/spark-idea/index.ts` — Edge function for AI twist generation

