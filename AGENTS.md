<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# ictl agent and merge rules

These rules apply to every agent and contributor working in this repository.

## Merge Gate (Required for all PRs)

Merging into `main` is ONLY allowed when:

1. There are **no open Cursor Bugbot issues**, AND
2. **Greptile** gives a **5/5 score**.

## Greptile Overrides

You are allowed to override a Greptile ruling ONLY if you genuinely believe it does not make sense. Whenever you override a Greptile ruling, you MUST document what was overridden (PR number, Greptile comment/finding) and the concrete reasoning in [`docs/GREPTILE_OVERRIDES.md`](docs/GREPTILE_OVERRIDES.md) in the repository before merging.

## Infrastructure Constraint

Never move out of the free tier on Vercel (Hobby) or Supabase (Free).

## Product Direction & Pragmatism

The v1 product spec is [`docs/SPEC.md`](docs/SPEC.md). Be deterministic and pragmatic: favor a clean, working first version over over-engineering.

## Verification

Run `npm run typecheck`, `npm run lint`, and `npm run build` before finishing any PR.
