## Plan: Multi-Feature Update (13 Items + Home Pet Redesign + DB Checkup)

This is a large batch. Below is a structured plan grouped into implementation rounds, with the Home Pet redesign and DB checkup handled separately.

---

### Round A: Quick UI Fixes (6 items)

**1. Zoo Keeper Ring Animation Fix**

- The ring SVG code (ZooKeeperGame.tsx lines 732-746) already calculates `offset = circumference - (pct/100) * circumference` correctly. The ring *should* visually deplete. If it appears full, the issue is likely that `stats[sm.key]` always returns 100.
- Verify the stat decay logic is running. Add `transition: stroke-dashoffset 0.8s ease` to the animated circle for smooth depletion.
- Add a fill-in animation on recovery: when `doAction` fires, temporarily animate the ring with a spring transition (CSS transition + class toggle or framer-motion `animate`).

**2. Haptic Feedback on Ring Tap**

- In `doAction` handler, add `navigator.vibrate?.(50)` before the stat update. Already have vibration patterns in `game-sounds.ts` — reuse `triggerHaptic('score')`.
- &nbsp;

**5. Remove Coming Soon Blur**

- In Index.tsx lines 498-501, remove the `backdrop-blur-[2px]` and `bg-background/60` from the overlay div. Keep the Lock icon centered.

**6. Ultra Pill Text**

- Profile.tsx line 229: Change `{user.subscriptionTier.toUpperCase()}` to `"ULTRA VIP ACCESS"` when tier is `ultra`. keep the icon as is.

---

### Round B: Navigation & Sorting (5 items)

**7. Collection Tab Icon**

- Profile.tsx line 307: Replace `🎒 MY COLLECTION` — the backpack emoji renders as red on some platforms. Change to `<Sparkles className="h-3 w-3 mr-1" />` or `<Diamond />` icon from lucide for a more fitting look.

**8. Remove Pet Button from Navbar, Use Red Dot on Avatar**

- Navbar.tsx: Remove the `petData` Link blocks (lines 117-129 and 140-153) that show the PawPrint icon.
- Instead, merge `petData.needsAttention` into the avatar button's red dot logic. Currently the avatar shows a red dot for `hasOpenChallenges`. Add `|| petData?.needsAttention` to that condition.
- Profile.tsx: The pet emoji link next to avatar (line 184-193) already exists. Add the red attention dot there if `petNeedsAttention` is true (already has `animate-pet-bounce`, just add the dot indicator).
- &nbsp;

**10. Sort by Rating Tiebreaker**

- Index.tsx line 179 and line 209: When sorting by rating, add tiebreaker by plays:
  ```
  .sort((a, b) => getRating(b) - getRating(a) || getPlays(b) - getPlays(a))
  ```

**11. "Get Started" Routes to Registration**

- Index.tsx line 292: Change `<Link to="/login">` to `<Link to="/login?mode=signup">`.
- Login.tsx: Read `mode=signup` from search params and default `isSignup` to true when present:
  ```
  const modeParam = searchParams.get("mode");
  const [isSignup, setIsSignup] = useState(isReferral || modeParam === "signup");
  ```

---

### Round C: Banner Pill Bilingual + DB Checkup

**12. Banner Pill — Bilingual Shuffle**

- Index.tsx line 257: The pill currently shows `WEB'S WEIRDEST GAME UNIVERSE`.
- Add a state that alternates between English (`"WEB'S WEIRDEST GAME UNIVERSE"`) and Chinese (`"異 世 界 遊 戲 檔 案"`).
- Use a `useEffect` with `setInterval` every 5 seconds to gently crossfade between them using `AnimatePresence`.
- For Asian IP detection: Use `Intl.DateTimeFormat().resolvedOptions().timeZone` to check if the timezone is in Asia (e.g. `Asia/Taipei`, `Asia/Tokyo`, `Asia/Shanghai`, `Asia/Hong_Kong`, `Asia/Seoul`). If so, start with Chinese. This is a client-side heuristic — no API call needed.

**13. DB Checkup Report**
This will be delivered as a chat evaluation covering:

- Current read/write patterns across all features
- Opportunities to reduce DB calls (e.g. the `game_sessions` full-table scan in `useGameLiveStats` will hit the 1000-row limit and get expensive)
- Recommendations for aggregation views, DB functions, or cron-based materialization
- Challenge polling optimization
- Profile reads consolidation

---

### Round D: Home Pet Redesign (Major)

This is a fundamental redesign from Tamagotchi-clone to gameplay-identity-mutation system. Key changes:

**Database Migration:**

- Add columns to `home_pets`: `stage` (enum: dormant/awake/playful/bonded), `dominant_mood` (enum: dark/sharp/fast/soft/fierce/chaotic), `mutation_traits` (jsonb), `games_played_count` (int), `hibernation_start` (timestamptz), `social_reactions` (jsonb).
- Add `home_pet_reactions` table for social one-tap reactions from other users.

**Core Mechanics:**

- **Dormant → Awake**: Track game sessions count. After 3 games, analyze genres from `game_sessions` to determine dominant mood. Store mood. Trigger wake-up animation.
- **Stage Progression**: Awake → Playful (all 4 stat interactions used once) → Bonded (7-day streak, no stat at zero during that week).
- **Stat Depletion Rates**: Food (8h), Bath (24h), Sleep (night window), Play (4h). Calculate decay client-side from `*_updated_at` timestamps — zero DB reads for current values.
- **Mutation System**: Store trait layers as JSON. After each game session, update traits based on game genre analysis. No Rive for now (requires external assets) — will implement later. no mutation at the moment. 
- **Hibernation**: If `last_visit` > 5 days ago, show cocoon state. On return, play hatching animation, add one random bonus trait.
- **Scene**: redesign the scene--picture the pet in a cozy , personalized micro apartment (think in korean style) the user could engage in meaningful mindful activities through the pet curating its own space by decorating it with collectibles, the pet coud have some calming solo routines like meditating, brewing tea,  reading a book, or watching virtual sunset for relishing "me time". The subtle commentary is that self-reliance and solitude can be fulfilling but still balanced with a gentle nudge toward community.
- **Social**: Make pet visible on public profile. Add reaction buttons. Add Share card generation (canvas-based 9:16 image export).

**Files affected:**

- `supabase/migrations/` — new migration for schema changes
- `src/components/home-pet/useHomePet.ts` — stage logic, mood calculation, mutation engine
- `src/components/home-pet/PetRoom.tsx` — scene updates, item animations, mood lighting
- `src/components/home-pet/PetAvatar.tsx` — mutation visual layers
- `src/pages/HomePet.tsx` — stage transitions, celebration animations
- `src/pages/Profile.tsx` — public pet display, reactions, share card
- `src/hooks/use-game-session.ts` — trigger mutation update after each session

---

### Implementation Priority (given credit constraints)

Given limited credits, I recommend this order:

1. **Round A + B** (items 1-11): All quick fixes in one implementation pass
2. **Round C** (item 12 + DB checkup report in chat)
3. **Round D** (Home Pet redesign): This is the largest piece and may need its own dedicated session

The DB checkup report will be delivered in the chat alongside the implementation, not as a code change.