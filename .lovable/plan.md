

## Plan: Apply same styling effects to Chinese text on lines 2 and 3

### Problem
Currently, when lines 2 and 3 switch to Chinese, their special styling (gradient on line 2, gold outline on line 3) is stripped — the code applies `LINE_STYLES[i]` only when `isChinese` is false (line 127: `style={isChinese ? {} : ...}`). The Chinese text renders as plain white.

### Fix
One-line change in `src/pages/Index.tsx` line 127: always apply `LINE_STYLES[i]` regardless of language.

```
// Before
style={isChinese ? {} : (i === 0 ? {} : LINE_STYLES[i])}

// After
style={LINE_STYLES[i] || {}}
```

This ensures the gradient (line 2) and gold-outline (line 3) effects persist when the text flips to Chinese.

### Files
- `src/pages/Index.tsx` — line 127, single style prop change

