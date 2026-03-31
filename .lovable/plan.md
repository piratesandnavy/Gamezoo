

# Fix Challenge Link Previews on Twitter/X

## The Problem

When a challenge link is shared on X, it shows a broken-looking preview ("GameZoo Central" with a generic icon) because the shared URL points to a **client-side SPA route** (`www.gamezoo.app/challenge/username/gameId`). Twitter's crawler doesn't execute JavaScript, so it only sees the static `index.html` meta tags — which have generic "GameZoo Central" titles and an expiring Google Storage image URL.

You already built a `challenge-share` Edge Function that serves **perfect OG tags** (dynamic title, score, game info) and then JS-redirects humans to the SPA. The problem is that the shared URL bypasses this function entirely.

## The Fix

**Route shared challenge links through the Edge Function.** When a user copies/shares a challenge, the URL should point to the Edge Function instead of the SPA route. The Edge Function serves rich OG meta tags to crawlers, then redirects real users to the vanity SPA URL.

Twitter displays the domain from `og:url`, so the card will still show "gamezoo.app" — users clicking it land on the proper SPA page.

### What Changes

**1. `src/components/ChallengeButton.tsx`**
- After creating a challenge, set `challengeLink` (the URL that gets shared/copied) to the Edge Function URL:
  ```
  https://<supabase-url>/functions/v1/challenge-share?slug={slug}
  ```
- Keep `vanityLink` as the SPA URL for display purposes within the app

**2. `src/components/ActiveChallenges.tsx`**
- Update `handleForward` to build the share URL via the Edge Function using the challenge slug, instead of the SPA route

**3. `src/components/games/ResultCard.tsx`**
- When sharing game results (non-challenge), the URL currently points to `/game/{gameId}`. This also gets generic OG tags. We can leave this as-is for now since it's a lower priority, or create a similar edge function later.

**4. `index.html` — Fix the OG image URL**
- The current `og:image` uses an **expiring** Google Storage signed URL that will break. Replace with a permanent hosted image (upload a proper OG image to `/public` or use Supabase storage with a public URL).

### How It Works (after fix)

```text
User shares link on X
  → URL: supabase-functions/challenge-share?slug=alice-snake-abc123
  → Twitter crawler hits Edge Function
  → Gets rich HTML with OG tags (title, score, dynamic image)
  → Card renders: "🎮 alice scored 420 — can you beat it?"

User clicks card on X
  → Browser hits Edge Function
  → JS redirect → www.gamezoo.app/challenge/alice/snake
  → SPA loads challenge landing page
```

### Files Modified
| File | Change |
|------|--------|
| `src/components/ChallengeButton.tsx` | Share Edge Function URL instead of vanity URL |
| `src/components/ActiveChallenges.tsx` | Same fix for forwarding challenges |
| `index.html` | Replace expiring OG image with permanent URL |

