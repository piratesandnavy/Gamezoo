

You're right — sending referred users to a page that says "WELCOME BACK" / "Sign in" is confusing. They should land directly on the signup view.

**Current behavior:** The `InvitePage` redirects to `/login?ref=invite`, and the Login page checks for `ref=invite` to default to signup mode. This already works — `isSignup` is set to `true` when `ref=invite` is present.

Let me verify the current code to confirm the issue.

Looking at the Login page code, line 14:
```ts
const isReferral = new URLSearchParams(window.location.search).get("ref") === "invite";
const [isSignup, setIsSignup] = useState(isReferral);
```

This should already default to signup mode for referral links. The logic looks correct. Let me check if there's a routing or redirect issue causing it not to work.

Actually, the code uses `window.location.search` but since React Router's `<Navigate>` is used, this should work. However, using `useSearchParams` would be more reliable with React Router. Also, the `isAuthenticated` check on line 22 redirects to `/` before the state can be set — but that's only for logged-in users, so it shouldn't affect new users.

**The existing code should work.** But if you're seeing the sign-in view, it could be a timing issue with `window.location.search`. The fix is minor — use React Router's `useSearchParams` hook instead.

## Plan

**File: `src/pages/Login.tsx`**
- Replace `window.location.search` with the already-imported `useSearchParams` hook (it's imported but unused on line 3)
- Use `searchParams.get("ref")` to reliably detect referral links

This is a one-line fix to ensure referral detection is consistent with React Router's navigation.

