

# Fix Auth Experience: Branding + Session Persistence

## Problem 1: Lovable Branding During Google Sign-In

This is a **configuration change**, not a code change. You need to set up your own Google OAuth credentials:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → APIs & Credentials
2. Create an OAuth 2.0 Client ID (Web application)
3. Add authorized redirect URL from Lovable Cloud's Auth Settings for Google
4. Add `gamezoo.app` and `lovable.app` as authorized domains on the consent screen
5. Copy the Client ID and Secret into Lovable Cloud → Users → Auth Settings → Google

This replaces the Lovable-branded consent screen with your own GameZoo branding. Users will see "GameZoo wants to access your Google account" instead of "Lovable".

<lov-actions>
  <lov-open-backend>Open Cloud Settings</lov-open-backend>
</lov-actions>

## Problem 2: Session Persistence — Code Fixes

### Root causes
- Service worker may cache navigation requests that interfere with OAuth redirects
- Refresh tokens getting invalidated (seen in auth logs: `refresh_token_not_found`)
- No proactive token refresh on app visibility change (user returns to tab/app after hours)

### Changes

**File: `vite.config.ts`** — Harden service worker config
- Add `skipWaiting: true` and `clientsClaim: true` to workbox so stale SWs don't serve old auth state
- Expand `runtimeCaching` NetworkOnly rule to cover all Supabase API calls (`/rest/v1/`, `/realtime/`, etc.), not just `/auth/v1/`

**File: `src/lib/auth-context.tsx`** — Add visibility-based session refresh
- Add a `visibilitychange` listener: when the user returns to the app (tab becomes visible), call `supabase.auth.getSession()` to proactively refresh the token before it expires
- This prevents the "come back after hours and session is dead" scenario
- Throttle to max once per 5 minutes to avoid unnecessary calls

**File: `src/integrations/supabase/client.ts`** — *Cannot edit (auto-generated)*, but the current config already has `persistSession: true` and `autoRefreshToken: true`, which is correct.

### Technical detail

```text
User returns to app after 2 hours
  ↓
visibilitychange fires (hidden → visible)
  ↓
getSession() triggers token refresh
  ↓
If refresh_token valid → new access_token, user stays logged in
If refresh_token expired → onAuthStateChange fires SIGNED_OUT → clean logout
```

## Files to edit
- `vite.config.ts` — Workbox hardening (skipWaiting, clientsClaim, broader NetworkOnly)
- `src/lib/auth-context.tsx` — Visibility-based proactive session refresh

## What you need to do (non-code)
- Set up your own Google OAuth credentials in Google Cloud Console
- Enter them in Lovable Cloud → Users → Auth Settings → Google

