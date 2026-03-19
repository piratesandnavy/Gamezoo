

# Featured Games Carousel: Loop, Auto-Rotate, Desktop Sizing, Layout Restructure

## Changes

### 1. Infinite loop (closed loop)
- After the last featured game slide, scrolling continues back to the first slide (the hero slide)
- Implement by detecting when `activeSlide` reaches `totalSlides - 1` and auto-scrolling back to slide 0 on the next advance
- For dot indicators, keep them reflecting the true position (no virtual duplication needed)

### 2. Auto-rotate with 3s interval
- Add a `setInterval(3000)` inside `HeroCarousel` that advances to the next slide
- When on the last slide, wrap back to slide 0
- Pause auto-rotation on user touch/hover and resume after interaction ends

### 3. Desktop: 2x card size
- On desktop (`md:` breakpoint and up), double the featured game card dimensions — increase `max-w-sm` to `max-w-2xl`, scale up emoji/text/padding proportionally
- Keep mobile size unchanged

### 4. Move search bar and daily challenge below carousel
- Remove the search input and `<DailyChallenge>` from inside slide 1 (the hero slide)
- Place them directly after the `HeroCarousel` component in the `Index` page — search bar first, then daily challenge
- Pass `searchQuery`/`setSearchQuery` props directly at the `Index` level instead of threading through `HeroCarousel`
- This simplifies the hero slide to just: BannerPill, title, subtitle, and CTA buttons

## Files to modify
- **`src/pages/Index.tsx`** — restructure `HeroCarousel` (remove search/daily from slide 1, add auto-rotate + loop logic, desktop card scaling), move search + daily challenge below the carousel in the main `Index` render

