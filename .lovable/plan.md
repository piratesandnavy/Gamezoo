

## Fix: Game Page Scroll & Back Button

### Issues
1. **Page scrolls down on load**, hiding the back button. The game page uses a custom scroll container (`h-[calc(100vh-4rem)] overflow-y-auto`) and after game over, it explicitly scrolls to the bottom (line 215). On initial load, the tall game content may push the page down or the browser restores scroll position within this container.
2. **Tesla sidebar back button** (line 517) links to `/` instead of `/#continue-playing`.

### Fixes

**1. Prevent scroll-on-load**
Add a `useEffect` in `GamePage` that scrolls the container to top on mount/gameId change:
```tsx
useEffect(() => {
  scrollContainerRef.current?.scrollTo({ top: 0 });
}, [gameId]);
```

**2. Fix Tesla sidebar back link**
Change line 517 from `to="/"` to `to="/#continue-playing"`.

### Files to edit
- `src/pages/GamePage.tsx` — add scroll-to-top effect + fix Tesla back link

