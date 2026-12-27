# LEGO Quadruped

Web control interface for a LEGO Pybricks quadruped, built with TanStack Start, Tailwind CSS, shadcn (`base-rhea`), Paraglide JS, and [`pybricks-direct`](https://github.com/thomasbrus/pybricks-direct).

## Getting Started

1. Install dependencies:
   ```bash
   bun install
   ```
2. Start the dev server:
   ```bash
   bun run dev
   ```
3. Open [http://lego-quadruped.localhost:3000/](http://lego-quadruped.localhost:3000/).

## Scripts

- `bun run dev` — Start development server
- `bun run build` — Build for production
- `bun run preview` — Preview production build
- `bun run generate-routes` — Regenerate TanStack Router route tree
- `bun run test` — Run tests with Vitest
- `bun run test:watch` — Run Vitest in watch mode
- `bun run lint` — Run ESLint
- `bun run typecheck` — Compile Paraglide messages and run TypeScript type checking
- `bun run format` — Format with Prettier
- `bun run format:check` — Check Prettier formatting
- `bun run ci` — Run the full CI check suite (typecheck, format check, tests, lint)
