# Tooling and CI

| Task       | Local                                       | CI                                    |
| ---------- | ------------------------------------------- | ------------------------------------- |
| Install    | `pnpm install`                              | `pnpm install --frozen-lockfile`      |
| Lint       | `pnpm lint` (`pnpm lint:fix` applies fixes) | `oxlint --format github`              |
| Format     | `pnpm format` / `pnpm format:check`         | `oxfmt --check`                       |
| Type check | `pnpm typecheck` (`tsc`)                    | `bun check` and `bun check -p convex` |
| Test       | `pnpm test` (`pnpm test:watch`)             | Sharded `vitest run`                  |
| Build      | `pnpm build`                                | `pnpm build`                          |

pnpm is the package manager. Bun runs only in CI, for `bun check`. Don't add a
package script named `check`: `bun check` would run it instead of the type
checker.

After `pnpm build`, `pnpm start:workers` serves the same build with up to
four Next.js processes sharing a port. Use it for concurrent local workloads
on a multicore machine with enough memory for multiple copies of Next.js.
It accepts the usual `next start` flags. `pnpm start` still uses one process.
Vercel manages its own concurrency.

## Linting (oxlint)

`.oxlintrc.json` mirrors ConnectVistoriasIA's ruleset:

- **Categories:** `correctness` as errors, `suspicious` and `perf` as warnings,
  across `eslint`, `typescript`, `unicorn`, `oxc`, `react`, `jsx-a11y`, and
  `import`.
- **React & correctness rules:** React Compiler-style rules (`react/purity`,
  `react/refs`, `react/immutability`, `react/set-state-in-effect`,
  `react/exhaustive-effect-dependencies`, `react/memo-dependencies`,
  `react/static-components`, `react/capitalized-calls`,
  `react/no-array-index-key`, `react/no-unstable-nested-components`) and tight
  correctness rules are enforced as errors.
- **`@shadcn/lint`:** enforces shadcn component usage (`shadcn/no-restyle`,
  `shadcn/no-raw-colors`, `shadcn/no-arbitrary-values`,
  `shadcn/no-inline-styles`, `shadcn/require-static-classes`,
  `shadcn/no-unknown-classes`) against `@/components/ui`. Vendored files in
  `src/components/ui/**` (and brand SVGs in `src/components/ui/svgs/**`),
  Next.js `ImageResponse` icons (`icon.tsx`, `apple-icon.tsx`), and the
  zero-Tailwind embed renderer (`src/app/(embed)/**`, `src/components/widgets/**`)
  are exempted via overrides.
- **Local plugin (`oxlint-plugin/index.ts`):** `testimony/no-comments` bans
  narration comments (allowing JSDoc, directives with `-- <reason>`, links, and
  license headers).
- **`reportUnusedDisableDirectives: "error"`:** flags stale lint suppressions.

## Formatting (oxfmt)

`.oxfmtrc.json` formats with LF line endings, no semicolons (`semi: false`),
double quotes, 2-space indentation, ES5 trailing commas, 80-column print width,
import sorting, and Tailwind class sorting (including inside `cn()` and
`cva()`). Oxlint's `sort-imports` is off so the two never disagree.

## Type checking

`bun check` is Bun's TypeScript checker, which follows TypeScript 7. Locally,
`pnpm typecheck` uses the installed `tsc`. To reproduce CI exactly without Bun,
run TypeScript 7 through pnpm:

```bash
pnpm dlx --package=typescript@7 tsc --noEmit
pnpm dlx --package=typescript@7 tsc -p convex --noEmit
```

TypeScript 7 checks side-effect imports, which is why `src/types/css.d.ts`
declares `*.css`. CI runs `next typegen` first so typed routes resolve.
`next build` skips type checking because CI checks types in its own job.

## Tests (Vitest + convex-test)

Tests live next to the code as `*.test.ts`. Convex functions run against an
in-memory backend from `convex-test`; `convex/test.setup.ts` provides:

- `setupBackend()`: a fresh backend with the Convex Auth and rate limiter
  components registered.
- `signInAs(backend)`: creates a user with a real session and returns a client
  acting as them (`as.query`, `as.mutation`), so tests go through the same
  `getAuthUserId` and membership checks as production.
- `acmeProject(backend)` (a project at `/c/acme`), `review` (a valid
  submission to it), and `only(items)` for common setup.

Prefer testing behavior through public functions: what a member, a stranger,
and an anonymous visitor can and cannot do.

## CI pipeline

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main`.

- `lint`, `typecheck`, `build`, and `test-plan` start at the same time.
- `test-plan` runs `scripts/test-shards.ts plan`. On a pull request it lists
  only the test files the diff can reach (`vitest list --changed
  origin/<base>`; changes to `package.json` or the Vitest config rerun
  everything). It then packs the files into up to four shards with the
  longest-first heuristic, using each file's recorded duration.
- `test` runs one job per shard, as soon as the plan is ready. A pull request
  that reaches no tests skips it.
- On `main`, `record-test-timings` merges the shards' JSON reports into
  `.test-timings.json` and saves it to the Actions cache. Every later plan
  restores the newest copy; files without a recorded time count as the median.
- `ci` passes when every job succeeded or was skipped. Make it the single
  required status check, because shard job names change with each plan.
