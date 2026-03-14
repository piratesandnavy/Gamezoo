

# Move Gem Shop into Profile Collectibles Section

## Concept
Replace the navbar gem pill + modal shop with an integrated **Collectibles & Shop** section on the Profile page. Two tabs: **"My Collection"** (owned items) and **"Shop"** (buyable items). Gem balance displayed as a header element within this section, not the navbar.

## Changes

### 1. `src/components/Navbar.tsx`
- Remove the gem balance pill button and `GemShop` modal import
- Remove `shopOpen` state
- Keep everything else (mute, profile link, sign in, etc.)

### 2. `src/pages/Profile.tsx`
- Replace the current Collectibles block (lines 250-277) with a tabbed component
- **Tab 1 — "MY COLLECTION"**: Shows owned collectibles (existing) + owned gem store purchases (skins, effects, frames) with an "Equip" button on cosmetics
- **Tab 2 — "SHOP"**: Embed the gem shop content inline (category filters, item grid, purchase flow) — reuse logic from `GemShop.tsx`
- Add gem balance display in the section header: `COLLECTIBLES · 💎 {gems}`
- Gem balance is clickable → scrolls/switches to Shop tab

### 3. `src/components/GemShop.tsx`
- Refactor from a modal component to an embeddable component (remove overlay/backdrop, accept `embedded` prop or just remove modal wrapper)
- Export the inner content as `GemShopContent` for embedding in Profile
- Keep the modal version available if needed elsewhere, but navbar no longer triggers it

### Files Changed

| File | Change |
|------|--------|
| `src/components/Navbar.tsx` | Remove gem pill, shop modal, and related state |
| `src/pages/Profile.tsx` | Add tabbed Collectibles section with "My Collection" + "Shop" tabs, gem balance in header |
| `src/components/GemShop.tsx` | Extract inner content into reusable `GemShopContent` component |

No database changes.

