# RULES.md — Non-negotiable rules

## A. Product honesty (highest priority)
1. Never claim guaranteed profit, accuracy, or results. Use "estimate", "range", "assumption".
2. Every data point shows its provenance: `live`, `cached`, `sample`, or `assumption`.
3. No fake testimonials, user counts, logos, certifications ("ISO", "SOC 2", "DPDP compliant").
   Allowed: "Designed with privacy principles: consent, minimal data, delete option."
4. Competitor claims only if verified from their official site; otherwise show "—".
5. Legal content is guidance, not advice. Rules come from the rules JSON/DB with official links,
   never from LLM output. Every rule shows `last_verified`.
6. Suppliers: "Curated from public sources. Not a quality guarantee." Never say "verified quality".
7. AI never produces numbers, legal rules, or supplier facts. It only explains existing results.
8. Landing may only advertise features that work in the app; Phase 2 items carry "Coming soon".
9. Important actions (PDF export, any future payment/ad/order) need explicit user confirmation.

## B. Scope
10. Build only what PRD.md marks as MVP. Phase 2 requests → add to MEMORY.md "Parked ideas", do not build.
11. One task at a time from TASKS.md; update its checkbox when done.

## C. Code
12. TypeScript strict mode. No `any` without a comment explaining why.
13. Python: type hints + Pydantic models for all request/response bodies.
14. Simulation/finance math lives ONLY in `apps/web/lib/`. Pure functions, no I/O, fully unit tested.
15. Components: small, single-purpose, in the correct folder; no business logic inside JSX.
16. No secrets in code or in the browser. Only `NEXT_PUBLIC_*` values may reach the client.
17. All forms validated with zod (web) and Pydantic (api).
18. Every async UI has loading, empty, and error states.
19. Prefer existing dependencies; ask before adding a new one and record it in TECH_STACK.md.
20. No `console.log` left in commits. No commented-out code blocks.
21. Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`); branches `feat/<id>-<slug>`; PR per task.

## D. UI/UX
22. Use ONLY tokens from DESIGN_SYSTEM.md. No hardcoded hex values in components.
23. Never put white text on Powder Blue; never use Taupe for body text (large text/icons/accents only).
24. Animate only `transform` and `opacity`. Durations from motion tokens. Respect `prefers-reduced-motion`.
25. No scroll-jacking. No autoplay sound. No animation that blocks interaction or reading.
26. Mobile-first: build 360px layout first. Touch targets ≥ 44px.
27. Every interactive element has a visible focus state and keyboard access.
28. Images: `next/image`, WebP/AVIF, explicit width/height, lazy below the fold.
29. Icons: lucide-react outline style, one stroke width.

## E. Security & data
30. RLS must exist for every table holding user data, with a test (see TESTING.md).
31. Rate-limit every public write endpoint.
32. Collect minimal personal data. Settings must include "Delete my account and data".
33. Never log emails, tokens, or business-idea text in server logs.
34. Exclude `.env*` files from every `grep` / `Select-String` search. Only `pnpm env:check` may read `.env*` files (printing variable names, `SET`/`EMPTY`, and key type only).

## F. Definition of Done (per task)
- Acceptance criteria in PRD/TASKS met · tests added/passing · lint + typecheck clean ·
  responsive at 360/768/1440 · a11y checked (keyboard + contrast) · loading/empty/error states ·
  no new hardcoded colors · TASKS.md and (if a decision was made) MEMORY.md updated.
