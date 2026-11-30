# Tailwind 3 compatibility

The app compiles CSS with Tailwind 3.4 to accommodate Safari 15. Next.js and
Browserslist configuration are independent of this CSS migration.

The installed shadcn preset uses Tailwind 4 class names. Do not edit
`components/ui/` to migrate those classes:

- `compatibility.mjs` normalizes source candidates for the V3 compiler and aliases
  generated selectors back to their original class names. It also reverses stacked
  variants to preserve V4's application order.
- `postcss-compatibility.cjs` applies those aliases before generating `:has()`
  polyfill selectors. It must run after Tailwind.
- `instrumentation-client.ts` initializes browser fallbacks before hydration.
- `app/globals.css` contains sRGB theme tokens and precomputed theme color mixes.

Keep `cn`: source components still use V4's class vocabulary, so class conflict
resolution should continue to understand that vocabulary.

New classes in application code should use V3-compatible syntax. If updating the
shadcn registry introduces new V4 syntax, extend the adapter and inspect the CSS
emitted for those components; a successful build alone cannot detect missing
utilities. Class names must be complete string literals, not constructed by
interpolating utility fragments.

On browsers without container queries, responsive fields retain their default
stacked layout. Optional effects such as balanced text and auto-sized textareas
fall back to normal browser behavior. The `:has()` polyfill runs only when native
support is absent, and should be checked for performance on the client's iPad.

Safari 15 visual and interaction checks are still required before declaring full
browser support. Do not clear Safari storage when checking saved workspaces.
