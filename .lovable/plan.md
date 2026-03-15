

## Add Bounce Animation to Pet Badge When Pet Needs Attention

### Changes

**`src/pages/Profile.tsx`**
1. Expand the `home_pets` query (line 53) to also fetch `nourishment_value, happiness_value, cleanliness_value, rest_value`.
2. Store a `petNeedsAttention` boolean (true if any need < 25).
3. On the pet badge `<Link>` (line 182), conditionally add `animate-bounce` class when `petNeedsAttention` is true.

**`src/index.css`**
Add a subtle custom bounce keyframe (`pet-bounce`) that's gentler than the default Tailwind bounce — a small vertical hop on a 2s loop. Apply via `.animate-pet-bounce`.

### Result
The pet badge next to the profile avatar will gently bounce when any of the four needs drops below 25%, drawing the user's attention without being distracting.

