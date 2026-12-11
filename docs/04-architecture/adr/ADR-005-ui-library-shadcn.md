# ADR-005: shadcn/ui on Tailwind CSS 4 as the UI library (UI_LIBRARY)

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-03 |
| Deciders | solution-architect (UI_LIBRARY = "shadcn/ui when suitable", `CLAUDE.md` §1a) |
| Related | DS-01; NFR-05, NFR-06, NFR-10; UX spec §4.2, §7 (palette B "Calm Teal", A-11) |

## Context
The front end is React (Next.js App Router) and no design system exists. The approved UX spec already maps
every screen to shadcn/ui components and blocks (sidebar, login, Dialog, Sheet, Sonner, Table, Calendar, Form)
and defines one token set (UX §7) in light and dark. WCAG 2.2 AA is required (NFR-05).

## Decision Drivers
- Matches the approved UX component mapping (no redesign).
- Accessible primitives (Radix) for dialogs, menus, tabs, switches (NFR-05).
- Components owned in the repo (themeable to UX tokens; no runtime theming library).
- Small client bundle (coding standards §7: ≤ 200 KB JS per route).

## Considered Options
### Option A — shadcn/ui + Tailwind CSS 4 + Radix (chosen)
- Pros: the UX spec is written against it; copy-in components we own; Radix accessibility; Tailwind tokens as CSS variables.
- Cons: updates are pulled by the CLI, not by a version bump; we own fixes in copied code.

### Option B — A packaged library (MUI, Mantine, Chakra)
- Pros: batteries included, versioned upgrades.
- Cons: re-theming to UX §7 fights the library; larger bundles; UX mapping would need redoing.

### Option C — Hand-built components on Tailwind only
- Pros: no dependency.
- Cons: re-implements dialog focus traps, menus, tabs; high accessibility risk.

## Decision
Use **shadcn/ui** (CLI `shadcn`, latest at S1) on **Tailwind CSS 4** with Radix primitives and Lucide icons.
- Components live in `src/components/ui/` and are **added only with the CLI** (`npx shadcn@latest add <component>`),
  never copied by hand; local edits to generated files are allowed only for token or accessibility fixes and are noted in the PR.
- `components.json`: style = the CLI's default style at S1; `rsc: true`; `tsx: true`; `tailwind.css: "src/app/globals.css"`;
  `tailwind.baseColor: "slate"`; `tailwind.cssVariables: true`; `iconLibrary: "lucide"`; aliases `components: "@/components"`,
  `ui: "@/components/ui"`, `lib: "@/lib"`, `hooks: "@/hooks"`, `utils: "@/lib/utils"`.
- **Theme**: UX §7 tokens are defined once in `globals.css` as CSS variables for `:root` and `.dark` and mapped to
  shadcn variables (`--primary` = `--brand`, `--ring` = `--brand-ink`, `--sidebar-*` = `--nav-*`, `--radius` = 12 px,
  plus custom `--th-*`, `--band-bg`, `--zebra`, `--carbs/--fat/--protein/--fiber`, `--success/--warning/--error`).
  No hex colours in components (coding standards §10). Dark mode follows the system via `next-themes` (`defaultTheme: "system"`).
- Inter via `next/font` (self-hosted at build: no runtime request to Google, NFR-04), tabular numbers utility.
- Feature components (food row, meal table, calorie ring, source badge, items list) are composed from `ui/` in
  `src/components/<feature>/`; Button keeps the four UX variants only.
- Animations: CSS transitions behind `motion-safe:` for the ring and bars (LOG-UI-09); the `motion` (Framer Motion)
  package is added only if a story needs choreography, wrapped for `prefers-reduced-motion`.

## Consequences
- Positive: direct build from the approved UX; accessible defaults; tokens in one place.
- Negative / trade-offs accepted: generated code in the repo (excluded from the `lib/` coverage gate, still linted).
- Follow-up actions: DS-01 story creates the token layer, shell (sidebar block + bottom bar) and the token contrast check.

## Amendment (2026-12-05, architecture v1.0.5, GitHub #33 and the NUT-14 reviews)
These are the facts of CLI 4.24.1 at S1. The decision itself is unchanged.
- `components.json`: `style` is `radix-nova` (the CLI default at S1, as decided). **`tailwind.baseColor` is `neutral`,
  not `slate`.** That is accepted (STD-07 / QLT-09): every colour comes from the UX §7 tokens in `globals.css`, so the
  base colour only seeds values that the token layer replaces. Re-running `init` to switch it would only churn
  generated files. Later `shadcn add` runs keep `neutral`.
- Helpers: the CLI installs the `cn` package (shadcn-ui/cn) in place of `clsx` + `tailwind-merge`, and the unified
  `radix-ui` package. `shadcn` is a devDependency because `globals.css` imports `shadcn/tailwind.css`. All are approved
  in architecture §11. `cn` is configured once in `src/lib/utils.ts`, and generated files import it from `@/lib/utils`
  (architecture §10 UI rule 2).
- `form` is an empty registry stub in 4.24.1. Forms use `field` with react-hook-form `Controller` (architecture §10 UI
  rule 1).
- Local edits made for CSP reasons count as allowed edits, in the same class as token and accessibility fixes, and are
  listed in the PR. Server-rendered style attributes are covered by ADR-007, and `<style>` injection by the nonce
  bridges in architecture §8.

## Verification
axe (Playwright) 0 serious/critical at 360 and 1440 px on every screen (NFR-05); viewport matrix 360/768/1024/1440
with no page-level horizontal scroll (NFR-06); `grep` test: no hex colours outside `globals.css`; bundle size check in build output.
