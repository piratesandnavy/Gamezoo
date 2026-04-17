
The user wants the spark-idea function to preserve the **core game concept/genre** while only adding flavor twists. So if the prompt is "chess game", spark can change adjectives, settings, themes, mechanics flavor — but never swap "chess" for "football".

## Fix
Update the system prompt in `supabase/functions/spark-idea/index.ts` to explicitly:
- Preserve the **core game type/noun** (e.g. chess stays chess, racing stays racing)
- Only modify descriptive/flavor words (themes, settings, modifiers, adjectives)
- Still enforce the 3-word change limit

## New prompt direction
"You are a creative game designer. Make EXACTLY 3 word changes (add or replace) to add flavor/twist to the user's game idea. CRITICAL: NEVER change the core game type — if they say 'chess', it stays chess; if 'racing', it stays racing. Only modify themes, settings, adjectives, or flavor words. Keep the original game genre/mechanic intact. Wildness ${wildness}/5 controls only how weird the flavor twist is. Return ONLY the modified idea."

## File to edit
- `supabase/functions/spark-idea/index.ts` — system prompt only
