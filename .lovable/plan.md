

# Gem Sink System Design — What Gems Can Buy Across GameZoo

## Current State

- **Gem earning**: Players earn gems from gameplay (score/100), bug reports (+5), daily spin wheel, and referrals
- **Gem spending**: Extra spins (10 gems), VIP rewards shop items (1500-5000 gems for cosmetics/badges) — but the rewards shop is display-only with no actual purchase flow
- **Gem packs**: 3 Stripe-backed packs exist ($0.99/100, $3.99/500, $7.99/1200)
- **Gap**: Almost nothing to actually spend gems on. The currency exists but the desire doesn't (violates Monetization Principle 8)

---

## Gem Sink Categories

### 1. In-Game Consumables (Per-Session Spenders)
These are spent during gameplay and need to be repurchased — the recurring revenue engine.

| Item | Cost | Effect | Available In |
|------|------|--------|-------------|
| **Revive / Continue** | 15 gems | After death, resume from where you died (1 per session) | All games with lives/death |
| **Score Shield** | 10 gems | Protect your current score — next death doesn't reset combo | Games with combo systems |
| **Slow Time** | 20 gems | 5-second slow-motion — gives breathing room in fast games | Speed-based games (Snake, Tetris, etc.) |
| **Hint Token** | 5 gems | Reveals one answer or highlights the next move | Puzzle games (Sudoku, Crossword, Minesweeper) |

Design rules:
- Max 1 revive per session (prevents pay-to-win feel)
- Consumables are offered contextually at the moment of need (death screen, stuck state) — never interrupting flow
- Consumables do NOT affect leaderboard scores (competitive integrity preserved — Principle 11)

### 2. Cosmetics (Permanent Unlocks)
One-time purchases that persist forever. The collection/completionism engine.

| Category | Examples | Price Range | Notes |
|----------|----------|-------------|-------|
| **Snake Skins** | Neon, Fire, Ice, Galaxy, Pixel Art | 200-800 gems | Applied per-game, visible in canvas renderer |
| **Ball Skins** (Breakout) | Flame ball, Crystal, Plasma | 200-600 gems | Trail color changes with skin |
| **Paddle/Piece Themes** | Cyberpunk, Retro, Nature | 300-600 gems | Tetris pieces, Breakout paddles |
| **Death Effects** | Pixel dissolve, Shatter, Fade to black | 400-1000 gems | Replaces default death animation |
| **Victory Effects** | Fireworks, Confetti storm, Lightning | 400-1000 gems | Plays on level clear / game win |
| **Profile Frames** | Bronze, Silver, Gold, Diamond, Animated | 500-2000 gems | Shown on leaderboards and profile |
| **Profile Badges** | "Early Adopter", "Gem Collector", "Streak Master" | 300-1500 gems | Displayed on profile card |

Design rules:
- Cosmetics are visible to other players (social proof drives desire)
- Seasonal/limited cosmetics rotate monthly (urgency — Principle 15)
- Legendary cosmetics remain spin/milestone exclusive (preserves rarity)

### 3. Convenience & Meta (Quality-of-Life)

| Item | Cost | Effect |
|------|------|--------|
| **Extra Daily Spin** | 10 gems (exists) | Additional spin on the VIP wheel |
| **Challenge Wager Top-Up** | Variable | Increase gem wager on challenges beyond default |
| **Score Multiplier Boost (1hr)** | 50 gems | 1.5x points for 1 hour (free tier only — subs get this built in) |
| **Streak Freeze** | 25 gems | Protects your daily streak if you miss a day (1 per week max) |

### 4. Content Unlocks (Tier-Appropriate)

| Item | Cost | Effect |
|------|------|--------|
| **Try a Pro Game (1 play)** | 30 gems | Free-tier players can sample any Pro game once | 
| **Unlock Extra Levels** | 50-100 gems | Additional level packs in games with level progression |

Design rule: This acts as the "ceiling preview" from Principle 3 — free players taste Pro content and want more.

---

## Gem Economy Balance

### Earning Rates (Free Player)
- ~5-15 gems per game session (score/100)
- +5 gems per bug report
- +50 gems on signup (existing)
- Daily spin can yield gems equivalent
- **Estimated**: ~30-50 gems/day for active free player

### Spending Pressure
- A revive per session = 15 gems → 2-3 sessions drain a day's earnings
- One cosmetic skin = 200-800 gems → 4-16 days of earning
- Streak freeze = 25 gems → half a day's earnings (feels fair for insurance)

### Sweet Spot
Free players can afford 1-2 consumables per day and save toward a cosmetic over ~1 week. This creates the "earned gems teach the value" dynamic (Principle 12) — they know what gems do, run out, and the $3.99 pack (500 gems) looks like a great deal.

---

## Starter Pack (Principle 9)

**"Welcome Bundle"** — shown after 3rd game session, one-time only:
- 500 gems + 1 exclusive "Founder" profile frame + 1 random rare skin
- Price: $1.99 (normally 500 gems alone = $3.99)
- Includes an exclusive cosmetic that can't be obtained any other way

---

## Implementation Plan

### Database
- New `gem_store_items` table: catalog of all purchasable items with type, cost, category
- New `user_purchases` table: tracks what each user has bought (cosmetics are permanent, consumables are per-session)
- New `user_active_cosmetics` table: which cosmetic is currently equipped per game/slot

### Code Changes
- New `src/lib/gem-store.ts`: item catalog, purchase logic, equipped state
- New `src/components/GemShop.tsx`: browsable shop UI accessible from navbar/profile
- Update game components to check for equipped cosmetics and render them
- Update `GameOverScreen` to offer contextual "Revive for 15 💎?" prompt
- Update `src/components/vip/LegendaryRewardsShop.tsx` to wire up actual purchase flow for non-legendary items

### Files Changed

| File | Change |
|------|--------|
| `src/lib/gem-store.ts` | New — item catalog, purchase helpers, equip logic |
| `src/components/GemShop.tsx` | New — full shop UI with categories, filtering, purchase flow |
| `src/components/games/GameOverScreen.tsx` | Add contextual revive/consumable prompt |
| `src/components/vip/LegendaryRewardsShop.tsx` | Wire purchase buttons to real gem deduction |
| `src/components/Navbar.tsx` | Add gem balance display + shop link |
| DB migration | `gem_store_items`, `user_purchases`, `user_active_cosmetics` tables with RLS |

