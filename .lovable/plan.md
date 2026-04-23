

# Receipt Screen + Bulk Redeem

Two additions on top of the existing rescue flow.

---

## 1. Confirmation receipt after a fine is paid

Today: paying a fine inside `PetRedemptionDialog` toasts "Fine paid!" and switches the dialog to the community-service progress view. There's no clear "transaction complete" moment, no record of what was paid, and no guidance on what to do next.

**New**: when a fine is paid (regular fine OR big-fine buyout), show a full-dialog **Receipt screen** before returning the user to the room.

### Receipt content

```text
┌────────────────────────────────────────┐
│         ✨ RESCUE CONFIRMED ✨          │
│                                        │
│         [pixel sprite — pet]           │
│             Mooshali                   │
│        Mouse · UNCOMMON                │
│                                        │
│  ───────────────────────────────────   │
│   Fine paid          250 💎            │
│   Method             Standard / Buyout │
│   Date               Apr 23, 2026      │
│   Receipt #          #A1B2-C3D4        │
│   Gem balance        780 💎            │
│  ───────────────────────────────────   │
│                                        │
│   Next steps                           │
│   • Mooshali is heading home           │
│   • Win 3 games to complete service    │
│     (or skipped if buyout)             │
│   • Tap "Play Random Game" to start    │
│                                        │
│   [ Play Random Game ]                 │
│   [ Back to Habitat ]                  │
└────────────────────────────────────────┘
```

- **Pet identity block**: `PixelAnimal` sprite + name + species + colored rarity chip (same `RARITY_CONFIG` styling as the carousel identity strip).
- **Receipt rows**: Fine paid (with 💎), Method (`Standard fine` or `Instant buyout`), Date (formatted), Receipt # (random short id `RCP-XXXX-XXXX` generated client-side, not persisted — purely cosmetic since gem ledger isn't a thing yet), New gem balance.
- **Next steps** copy adapts to the path:
  - Standard fine → "Win N games to bring {Name} home" + Play Random Game CTA.
  - Buyout → "{Name} is already home — go say hi!" + "Back to Habitat" closes the dialog.
- **Actions**: Primary = `Play Random Game` (reuses existing `playRandomGame` random-pick logic from `PetRedemption.tsx`). Secondary = `Back to Habitat` (closes dialog).

### Implementation

- Refactor `PetRedemption.tsx` to track a new internal screen state: `'fine' | 'service' | 'receipt'`. After `handlePayFine` and `handleBuyout` succeed, set screen → `receipt` instead of immediately calling `onFinePaid`/`onBuyout`.
- The receipt screen captures the `paidAmount`, `method`, `receiptId`, and `newGemBalance` in local component state at the moment of payment.
- Tapping `Back to Habitat` calls `onFinePaid()` (or `onBuyout()`), which the dialog wrapper already maps to `handleResolved` → close + refresh.
- The existing community-service progress view still renders normally on subsequent dialog opens (when `communityServiceRemaining > 0` and `< serviceTotal`).

---

## 2. "Redeem all" — pay fines for multiple sheltered pets in one flow

Today: each sheltered pet must be tapped + redeemed individually. With 2–5 pets that's tedious.

**New**: a `Redeem All` action visible in the rescue banner whenever **2+ pets** are sheltered.

### Banner update

`HabitatCarousel.tsx` rescue banner gets a second button when `shelteredPets.length >= 2`:

```text
🚨 Mooshali is at the shelter (+2 more)        [Redeem]  [Redeem All 💎720]
```

The chip total = sum of `seizureFine` across all sheltered pets. If the user can't afford the bundle, the chip turns red and the button is disabled with a tooltip "Need X more gems".

### Bulk dialog: `BulkRedeemDialog`

Tap → opens a new modal (`src/components/home-pet/BulkRedeemDialog.tsx`):

```text
┌────────────────────────────────────────┐
│       💸 RESCUE 3 PETS AT ONCE         │
│                                        │
│   ☑ Mooshali  Mouse · UNCOMMON  250💎  │
│   ☑ Pip       Cat   · COMMON    150💎  │
│   ☑ Ember     Fox   · RARE      400💎  │
│  ───────────────────────────────────   │
│   Total                         800💎  │
│   Your balance                  1,030💎│
│  ───────────────────────────────────   │
│                                        │
│   Each pet still needs N service wins  │
│   to come home. (Or use individual     │
│   buyout for instant rescue.)          │
│                                        │
│   [ Pay 800💎 — Redeem 3 pets ]        │
│   [ Cancel ]                           │
└────────────────────────────────────────┘
```

- Each row is a checkbox so the user can deselect any pet they'd rather handle separately. Total updates live.
- Disabled rows: pets the user can't afford individually (rare edge case but safe to surface) show a faint "Insufficient" tag.
- Confirm CTA shows the live total; disabled when total > balance.

### Confirm logic

Implemented as a new method `bulkRedeemFines(petIds: string[])` on `useHomePet.ts`:

1. Re-fetch fresh `userGems` and the latest `home_pets` rows for the selected ids (race safety — another tab might have changed something).
2. Validate: total fine ≤ current gems, and each pet still has `seized_at OR donated_at` set and `community_service_remaining === 0`.
3. **Single gem deduction**: one `update profiles set gems = gems - <total>` call (atomic from the user's perspective).
4. **Per-pet update**: loop and `update home_pets set community_service_remaining = service_total` for each id. Done sequentially, but if any fails after the gem deduction, log to console + toast a partial-success message — don't try to refund (gems are cheap, partial success is fine and the user can try the failed pet again from its tile).
5. Returns `{ ok, paidAmount, redeemedIds, failedIds }`.
6. Refresh via `loadAllPets()` + `loadPet()`.

### Receipt for bulk

After a successful bulk redemption, show a **bulk receipt** screen inside `BulkRedeemDialog` mirroring the single-pet receipt:

```text
✨ 3 PETS RESCUED ✨

[mini sprites row: 🐭 🐱 🦊]

Total paid          800 💎
Date                Apr 23, 2026
Receipt #           RCP-A1B2-C3D4
Gem balance         230 💎

Each pet still needs to complete community
service before coming home. Tap any pet
in the Habitat to start their service.

[ Back to Habitat ]
```

If `failedIds.length > 0`, the receipt lists which pets failed and tells the user to retry from the carousel tile.

### Cross-feature note

The bulk flow only handles **standard fines** (the 250-gem path that triggers community service). It does **not** offer bulk buyout — buyouts are 800 gems each and intentionally feel premium / one-at-a-time. The dialog has a small footer link: "Need instant rescue? Open a pet individually for the buyout option."

---

## Files

- **Edit** `src/components/home-pet/PetRedemption.tsx`
  - Add `screen: 'fine' | 'service' | 'receipt'` state + a `lastReceipt` capture.
  - After `handlePayFine` / `handleBuyout` success → set `screen='receipt'` instead of calling `onFinePaid`/`onBuyout` immediately.
  - New `<Receipt>` sub-render with sprite, rarity chip, paid amount, method, date, receipt id, new balance, next-steps copy, Play Random Game + Back to Habitat buttons.
- **New** `src/components/home-pet/BulkRedeemDialog.tsx`
  - Multi-select list of sheltered pets, live total, Pay CTA, then in-place receipt screen.
- **Edit** `src/components/home-pet/HabitatCarousel.tsx`
  - In the rescue banner: when `shelteredPets.length >= 2`, render a `Redeem All <total>💎` button next to `Redeem` that opens `BulkRedeemDialog`.
- **Edit** `src/components/home-pet/useHomePet.ts`
  - Add `bulkRedeemFines(petIds: string[]): Promise<{ ok: boolean; paidAmount: number; redeemedIds: string[]; failedIds: string[]; error?: string }>`.
  - Expose alongside existing `setActivePetId` / `awakenCollectible`.
- **Edit** `src/components/home-pet/PetStickerWidget.tsx`
  - Pass `bulkRedeemFines` and `userGems` down to `HabitatCarousel` (most are already plumbed).

## Out of scope

- Persisting receipts to a `gem_ledger` table — the receipt # is cosmetic for now.
- Bulk buyout (intentional — keep buyout premium and per-pet).
- Email/share receipt — not requested.
- A `Redeem All` shortcut from the per-pet `PetRedemptionDialog` (entry point stays in the banner only).

