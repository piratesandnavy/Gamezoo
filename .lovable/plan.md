

## Pet Avatar Entry Point — Next to User Avatar in Navbar

### What
Add the player's pet emoji avatar next to their profile avatar in the navbar. Tapping the pet navigates to `/home-pet`. The pet is a small circular element with the species-specific frame glow, sitting right beside the user avatar.

### Implementation

**File: `src/components/Navbar.tsx`**

1. **Fetch pet data** — Query the `home_pets` table for the authenticated user's pet (species, name, emoji). Use a lightweight `useEffect` or inline query on mount, cached in state.

2. **Render pet avatar beside user avatar** — In the non-profile route branch (lines 101-116), right before the `<Link to="/profile">` block, add a `<Link to="/home-pet">`:
   - Small circular div (`h-8 w-8 rounded-full`) with the species frame glow as `box-shadow`
   - Pet emoji centered inside at ~16px
   - Subtle breathing CSS animation (`scale` pulse, 3.5s cycle)
   - If pet needs are low (any below 25%), add a soft rose pulse ring (similar to the challenge dot indicator)

3. **No pet = no icon** — If the user has no pet yet, don't show anything (or optionally show a faint paw outline that links to `/home-pet` to discover the feature).

4. **Profile page behavior** — When on `/profile`, the pet avatar still shows (it replaces the user avatar area with the PLAY button, but the pet stays visible next to PLAY).

### Visual layout (navbar right side)
```text
[ 🔊 ] [ 🐱 ] [ 👤 username ] [ ⎋ ]
         pet    user avatar    logout
```

### Data
- Uses existing `home_pets` table — just need `species` and `needs` columns
- Species config already maps species → emoji and frameGlow in `species-config.ts`

### Changes
- **`src/components/Navbar.tsx`** — Add pet query, render pet avatar circle with Link to `/home-pet`

