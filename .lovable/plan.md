

# Fix Challenge URLs and QR Codes — Use `www.gamezoo.app`

## Problems Found

1. **Edge function `challenge-share` hardcodes `gamezoo.lovable.app`** (line 51) — the redirect URL for humans and the `og:url` both point to the old Lovable subdomain instead of `www.gamezoo.app`
2. **Edge function `challenge-og-image` hardcodes `gamezoo.lovable.app`** (line 138) — the branding text in the SVG scorecard
3. **Profile.tsx invite links hardcode `gamezoo.lovable.app`** (lines 747, 751, 769, 782, 794, 805) — all invite/referral links use the old domain
4. **LegalDialog.tsx references `gamezoo.lovable.app`** — legal text mentions the old domain
5. **`www.gamezoo.app` vs `gamezoo.app`**: Both work (Cloudflare serves both). Using `www.gamezoo.app` is fine since the SSL cert is for `www.gamezoo.app`.

**Login issue**: The challenge landing page itself does NOT require login (confirmed via browser test). The "login required" issue was likely caused by sharing the `gamezoo.lovable.app` preview URL, which requires Lovable workspace access. Once all URLs point to `www.gamezoo.app`, this problem goes away.

## Changes

### 1. `supabase/functions/challenge-share/index.ts`
- Line 51: Change `https://gamezoo.lovable.app` → `https://www.gamezoo.app`

### 2. `supabase/functions/challenge-og-image/index.ts`
- Line 138: Change `gamezoo.lovable.app` → `www.gamezoo.app`

### 3. `src/pages/Profile.tsx`
- Replace all `gamezoo.lovable.app` references with `www.gamezoo.app` (lines 747, 751, 769, 782, 794, 805)
- QR code on line 805 already uses the URL variable, so fixing the URL string fixes the QR

### 4. `src/components/LegalDialog.tsx`
- Replace all `gamezoo.lovable.app` references with `www.gamezoo.app`

### 5. `src/components/ChallengeButton.tsx`
- No change needed. It uses `window.location.origin` which correctly returns `https://www.gamezoo.app` on the published site. The QR code on line 340 uses `challengeLink` which is already set from `window.location.origin`.

### 6. `src/components/ShareButton.tsx`
- No change needed. QR code uses `shareUrl` which is built from `window.location.origin`.

All changes are simple string replacements. No logic changes.

