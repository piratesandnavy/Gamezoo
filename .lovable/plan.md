

# Fix Challenge Share Link Format

## Problem
The shared challenge link exposes the raw Supabase function URL (`fwuwiztsebzejfimeueh.supabase.co/functions/v1/challenge-share?slug=...`), which looks untrustworthy. Users want to share the clean vanity URL (`gamezoo.lovable.app/challenge/px5/solitaire`).

## Tradeoff
The edge function URL exists so crawlers (iMessage, Discord, Twitter) see OG meta tags for rich link previews. A pure SPA URL won't render OG tags for most crawlers. However, user trust matters more — and many modern platforms (Twitter, Discord) do execute some JS or will still show the URL itself as a clean preview.

**Proposed approach**: Use the clean vanity URL as the copied/shared link. Keep the edge function available but don't force it as the primary share URL. The OG image issue can be revisited later with a proper custom domain or proxy setup.

## Changes

### `src/components/ChallengeButton.tsx`
- Change `copyLink()` to copy the vanity URL (`gamezoo.lovable.app/challenge/px5/solitaire`) instead of the edge function URL
- Update `handleCreate` to set the vanity URL as the primary `challengeLink`
- Keep vanity link display as-is (it already shows the clean URL)

**~5 lines changed in one file.**

