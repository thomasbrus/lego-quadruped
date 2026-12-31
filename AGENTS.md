# Agent Guidelines

## Local Development URLs

- Always use `http://lego-quadruped.localhost:3000/` when opening, previewing, or verifying the web app in the browser (never `http://localhost:3000/`).
- Always use `http://lego-quadruped-video.localhost:3001/` when opening, previewing, or verifying Remotion Studio (`bun run video:studio`) in the browser (never `http://localhost:3001/`).

## 3D Model Orientation Conventions

All 3D geometry uses Three.js right-handed Y-up coordinates in LEGO studs (1 stud = 8 mm).

- **Submodels & robot assembly (`src/submodels/`, `src/assembly/`)**: Model every submodel in the robot's body frame — **`+X` forward, `+Y` up, `-Z` left / `+Z` right** — so submodels mount in `QUADRUPED_ASSEMBLY` at `[0, 0, 0]` rotation (or `[0, 180, 0]` for front/back or left/right mirrored instances).
- **Library parts (`src/parts/`)**: Orient parts by part family, centered on the stud grid (with `userData.gridOffset` set to `0.5` on even-stud axes):
  - **Structural flat parts** (liftarms, frames, connector blocks, worm sliders): lie flat in `XZ`, primary length along `X`, primary hole/bore axis along `Y`.
  - **Linear shaft parts** (axles, pins, worm screws, axle-pin hubs): shaft/length axis along `X`, any perpendicular hole along `Y`.
  - **Rotational disc parts** (gears, turntables, wheels, tires): lie flat in `XZ`, rotation/axle axis along `Y`.
  - **Powered components** (motors, hubs): length along `X`, upright with top face / output hub on `+Y`, width along `Z`.

## UI & Styling

- Components use shadcn with the `base-rhea` style (`@base-ui/react`, Tailwind CSS v4, Lucide icons, Inter Variable font).
- Reuse existing UI and feature components (`IconButton`, `EmptyState`, `Table`, `PageShell`, `CameraToolbar`, `CameraZoomControls`, `AxesToggleButton`, `CatalogCard`, `CatalogTableCard`, `BricklinkLink`, `hub-telemetry`) instead of duplicating markup and styles. When a non-trivial UI pattern is needed in two or more places, extract a shared component rather than copying it.
- Do not add a colored left border to cards; it looks like AI slop.
- Keep drawer, bottom-sheet, and dialog backdrops as a plain translucent scrim without `backdrop-blur` so the UI stays crisp and underlying context remains legible.

## Typography & Contrast

- Render text with `Text` from `@/components/ui/text` (`variant`: `title`, `heading`, `label`, `body`, `eyebrow`, `caption`, `metric`, `mono`; plus `tone`, `weight`, and `as`) instead of repeating typography classes. Use `textVariants()` to style other components' text slots, and add a variant rather than repeating a new class combination.
- Never combine very small text (`text-xs`, `text-[11px]`, `text-[10px]`) with muted colors (`text-muted-foreground` or low opacity) — the combined size and low contrast makes text hard to read.
- Use at least `text-sm` for body copy, checklists, descriptions, and any `text-muted-foreground` text.
- When compact `text-xs` labels or metadata are needed, pair them with full-contrast `text-foreground`.
- Use `IconButton` from `@/components/ui/icon-button` for icon-only buttons so they always have a tooltip describing their action and an accessible name.
- Keep tooltip text short: use an action such as "Rename", not "Rename <thing name>".

## Interactive Controls & Popups

- Identify the underlying UI pattern before building a control and apply its standard affordances consistently rather than mixing and matching ad-hoc styles — for example, labeled buttons that open a dropdown menu must include a trailing chevron (`ChevronDownIcon`), overflow action menus use an ellipsis icon, and direct action buttons do not.
- Make important buttons easy to click: size buttons according to their role and context — for primary, confirmation, and dismissal actions in drawers or dialogs (such as "Done", "Save", and "Cancel"), use larger targets (`size="lg"`, and `flex-1` / generous width in footers) rather than compact `size="sm"` buttons. Reserve `sm` / `icon-sm` for dense toolbars, inline controls, and card headers.
- Always set explicit `side` and `align` placement on popovers, dropdown menus, and selects based on where the trigger is positioned instead of relying on default center alignment (for example, `side="bottom" align="end"` for triggers on the right edge of a card or toolbar, and `side="bottom" align="start"` for triggers on the left).

## Contextual Copy

- Write concise UI copy with its surrounding context in mind. Avoid spelling out information that is already clear from a control's placement or nearby interface.
- Communicate what matters to the user rather than implementation details — avoid exposing internal storage engines or low-level method names in the UI.

## Terminology

- Use the same terminology consistently across code (types, variables, functions), data (URL search params, message keys, storage keys), and UI copy.
- When renaming a concept in the UI, rename its corresponding types, URL parameters, and translation keys in the same change so legacy terms do not linger (for example, `hole-centers` and `stud-edges` rather than legacy `axle` / `liftarm`).

## Translations

- Never hardcode user-facing copy. Add it to `messages/en.json` and render it with `m.<key>()` from `src/paraglide/messages` (generated by Paraglide JS; do not edit or commit `src/paraglide/`).
- Prefix keys by feature and reuse `common_*` keys for shared labels such as "Save" and "Cancel".
- Use message parameters and plurals instead of concatenating strings in code.
- Call messages at render time, not at module load, so they follow the active locale; use getters or functions for static lookup tables.

## Testing

- Tests run with Vitest (`jsdom` environment).
- Test web UI through the DOM with Testing Library (`screen`, `userEvent`) and accessible roles or labels instead of matching HTML strings. Use `renderApp(path)` from `test/render.tsx` to mount real routes.

## Verification

Keep verification proportional to the change:

- **Copy, styles, or layout edits**: Skip tests, lint, and builds. Run `bunx tsc --noEmit` only if types or imports changed.
- **Scoped logic or component changes**: Run only the relevant test file (`bunx vitest run <path>`) and lint the changed files (`bunx eslint <paths>`).
- **Cross-cutting changes** (routing, shared state, config, plugins, protocol): Run `bun run test`, `bun run lint`, and `bun run build`.
- **Formatting**: Run `bun run format` after every code change; it only rewrites files that need it. Use `bun run format:check` to verify without writing.
- Batch edits and verify once at the end rather than after every intermediate step.

## Code Hygiene

- Avoid comments that restate the code; extract a well-named function or component instead. Only comment non-obvious constraints.
- Keep functions and components small and extract heavily styled single-use elements into named local components.
- Match filenames to exports: a file named after a specific hook or component must export a symbol with that name.
- Use `max-sm:hidden` / `max-md:hidden` rather than `hidden sm:block` to hide elements below a breakpoint, keeping the element's base `display` class intact.
- React Compiler handles memoization; do not add `useMemo`, `useCallback`, or `memo` purely for performance.
