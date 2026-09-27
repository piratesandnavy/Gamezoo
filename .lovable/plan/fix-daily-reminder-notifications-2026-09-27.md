# Fix daily reminder notifications

## Problem (confirmed)
The daily reminder sends a plain, unencrypted message to each phone/browser. Push services reject it, so no one who turned on reminders receives anything, and the failure is silent.

## What changes
- Send reminders in the proper encrypted push format so browsers accept them.
- Make sure the sending keys match the key the app uses when players subscribe; if they don't, generate a fresh matching pair (existing subscribers would need to toggle the bell once).
- Report failures clearly (error status when every send fails) so it shows up in monitoring.
- Remove dead subscriptions on 403 as well as 404/410 after a key refresh.

## Technical details
- `supabase/functions/send-daily-reminder/index.ts`: replace hand-rolled fetch with `npm:web-push` (`setVapidDetails`, `sendNotification` with `{endpoint, keys:{p256dh, auth}}`), which does aes128gcm encryption + VAPID JWT.
- Compare `VAPID_PUBLIC_KEY` secret with the hardcoded key in `src/hooks/use-push-notifications.ts`; if mismatched, rotate both and clear `push_subscriptions`.
- Return HTTP 500 when `sent === 0 && failed > 0`.
- Deploy and test via the function test tool with one subscription.
