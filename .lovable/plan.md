

# Show signed-in user credit instead of name/email inputs

## What changes

When the user is authenticated, replace the two input fields (name and email) with a compact profile badge showing their avatar and a credit line like "Submitting as **username**". The name/email inputs remain for anonymous visitors.

## Technical details

**File: `src/components/SuggestGameForm.tsx`**

1. Import `Avatar`, `AvatarImage`, `AvatarFallback` from `@/components/ui/avatar`
2. Replace the `<div className="grid gap-4 sm:grid-cols-2">` block (lines 264-267) with a conditional:
   - **If authenticated**: Show a flex row with the user's avatar (small, ~h-8 w-8) and text "Submitting as **{username}**" styled with muted foreground. Auto-populate `name` and `email` from `user` context so the form submission still works.
   - **If not authenticated**: Keep the existing name and email `<Input>` fields as-is.
3. Update `handleSubmit` to use `user.username` and `user.email` when authenticated, bypassing the empty-field check for those two fields.

