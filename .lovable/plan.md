

## PWA Implementation Plan for GameZoo

Your research notes cover the concept well. Here is the concrete plan to implement it within the Lovable/Vite stack.

### Approach: `vite-plugin-pwa`

Rather than hand-writing a service worker and manifest, we use the **vite-plugin-pwa** package. It auto-generates the manifest, service worker (via Workbox), and handles cache busting — far more reliable than a manual `sw.js`.

---

### Step 1 — Install `vite-plugin-pwa`

Add the `vite-plugin-pwa` dependency.

### Step 2 — Configure in `vite.config.ts`

Add `VitePWA()` to the plugins array with:
- **Manifest**: name, short_name, theme_color (`#7c3aed`), background_color (`#0f0f1a`), display `standalone`, icons pointing to the giraffe logo (we will use the existing `giraffe-logo.png` as a single 512x512 icon — it is already the right size).
- **Workbox config**: `navigateFallbackDenylist: [/^\/~oauth/]` (required to avoid caching OAuth redirects).
- **registerType**: `autoUpdate` so new versions deploy silently.

### Step 3 — Update `index.html`

Add iOS-specific meta tags:
- `apple-mobile-web-app-capable`
- `apple-mobile-web-app-status-bar-style`
- `apple-mobile-web-app-title`
- `apple-touch-icon` pointing to the giraffe logo
- `theme-color` meta tag

### Step 4 — Create `useInstallPrompt` hook

A small hook (`src/hooks/use-install-prompt.ts`) that:
- Captures the `beforeinstallprompt` event
- Tracks `isInstalled` via `display-mode: standalone` media query
- Exposes `triggerInstall()` function
- Detects iOS for manual install guidance

### Step 5 — Create an Install Banner component

A `src/components/InstallBanner.tsx` component that:
- Shows after a positive moment (e.g., visible on the home page or profile, not mid-game)
- On Android/desktop: shows "Add to Home Screen" button using the captured prompt
- On iOS: shows the Safari share-sheet instructions
- Can be dismissed and stays dismissed (localStorage flag)

### Step 6 — Copy giraffe logo to `public/`

Copy `src/assets/giraffe-logo.png` to `public/pwa-icon-512.png` so the manifest can reference it at `/pwa-icon-512.png`. We will also generate a 192x192 variant reference (the plugin can handle a single icon).

---

### What this does NOT include (yet)

- **Push notifications**: Requires a VAPID key setup and backend endpoint — can be added later as a separate feature.
- **Multiple icon sizes**: We start with the 512px giraffe logo. Proper maskable icons in all sizes can be designed later.
- **Offline game play**: Games depend on runtime state; the service worker will cache the app shell but full offline gameplay needs per-game work.

### Technical details

- `vite-plugin-pwa` generates the service worker at build time via Workbox
- The manifest is injected into `index.html` automatically by the plugin
- iOS meta tags must be added manually to `index.html` since Safari ignores the web manifest for some features

