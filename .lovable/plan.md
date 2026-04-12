# Fullscreen Button for Community Games

## What we're building

An icon-only fullscreen button (using the `Maximize` Lucide icon) placed to the right of the Challenge button inside the user-generated game window. When tapped, the community game's iframe expands to a fullscreen overlay with a close button to return.

## Technical approach

### 1. Add fullscreen state to `GamePage.tsx`

- Add `isCommunityFullscreen` state
- Next to the ShareButton inside the user-generated game window, conditionally render a fullscreen icon button when `isCommunityGame` is true
- Render a fullscreen overlay when `isCommunityFullscreen` is true: fixed inset-0 z-50 with the CommunityGameRenderer filling the viewport, plus a close (X) button in the top-right corner

### 2. Layout of the button row 

Change the flex layout so the ShareButton and the new fullscreen button sit side-by-side:

```
[Challenge Button] [⛶ Fullscreen]

```

### 3. Fullscreen overlay

- Fixed overlay covering the entire screen (`fixed inset-0 z-[60] bg-background`)
- CommunityGameRenderer rendered at full width/height
- Close button (`X` icon) at top-right with `absolute top-4 right-4 z-10`
- The iframe in CommunityGameRenderer already handles `w-full h-full`, so it will fill the overlay naturally

### Files changed


| File                     | Change                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `src/pages/GamePage.tsx` | Add fullscreen state, icon button next to ShareButton for community games, fullscreen overlay with close button |
