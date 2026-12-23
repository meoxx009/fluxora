# AGENTS.md — Instructions for AI coding agents (Antigravity + skills + Mobbin)

## 0. Mission
Build FLUXORA exactly as specified in the docs. Quality and honesty over feature count.

## 1. Reading order (always, at the start of a session)
1. MEMORY.md → 2. RULES.md → 3. PRD.md → 4. ARCHITECTURE.md → 5. DESIGN.md + DESIGN_SYSTEM.md
→ 6. DATABASE_SCHEMA.md / TECH_STACK.md as needed → 7. TASKS.md (pick the next unchecked task).
If docs conflict: RULES.md > PRD.md > ARCHITECTURE.md > DESIGN docs > TASKS.md. Ask the human to resolve conflicts; never silently choose.

## 2. Workflow per task
1. Restate the task and its acceptance criteria (PRD FR-IDs).
2. **Brainstorm/plan first** (use the installed planning/brainstorming skill, if available): list files to touch, risks, tests.
3. For any UI: **search Mobbin** for the relevant pattern (see DESIGN.md §2 terms), save 2–3 notes
   to `docs/references/<screen>.md` (what to borrow and why). Do not copy pixel-for-pixel.
4. Write tests first for logic (TDD skill if available): finance, simulator, scoring, RLS.
5. Implement in small commits using tokens and components only.
6. Self-review with the verification/code-review skill: run lint, typecheck, tests, build; check 360px and 1440px; check keyboard and reduced-motion.
7. Update TASKS.md checkbox and MEMORY.md (if a decision was made). Then stop and report.

(Skill names vary by installation. Use the closest available: brainstorming, planning, TDD, debugging, verification, code review, frontend design.)

## 3. Hard prohibitions
- Do not build Phase 2 items. Do not add dependencies without recording them in TECH_STACK.md.
- Do not invent statistics, testimonials, competitor data, legal rules, or supplier facts.
- Do not hardcode colors, fonts, or magic numbers outside tokens/config.
- Do not put secrets in code or client bundles. Do not disable RLS "temporarily".
- Do not recompute simulation in the backend.
- Do not mark a task done if tests fail or states (loading/empty/error) are missing.

## 4. When uncertain
Ask one concise question with 2–3 options and your recommendation. Prefer reversible choices.

## 5. Output format when finishing a task
```
Task: T1.2
Changed: <files>
Tests: <what ran, pass/fail>
Verified: 360px ✓ 1440px ✓ keyboard ✓ reduced-motion ✓ (or N/A)
Decisions: <if any → added to MEMORY.md>
Next: <next unchecked task>
```

## 6. Agent roles (if running parallel agents)
| Role | Scope | Must not touch |
|---|---|---|
| Frontend agent | apps/web UI, content, motion | lib/simulator.ts math, DB policies |
| Logic agent | lib/finance.ts, lib/simulator.ts, worker, tests | UI styling |
| Backend agent | apps/api, supabase migrations | UI |
| Content agent | legal/suppliers/niches JSON, FAQ, copy | code |
Merge through PRs; one task per PR.

## 7. Animation guidance for agents
Use `motion/react` only. Create reusable wrappers in `components/motion/` (Reveal, Stagger, CountUp, DrawPath).
Never animate layout-affecting properties. Every animation must have a reduced-motion fallback.

## 8. Close-out
At the end of every task, before reporting done:
1. Run format, lint, env check (`pnpm env:check` / `pnpm test:env`), unit tests (`pnpm test`), `pytest`, typecheck (`pnpm typecheck`), build (`pnpm build`), and the relevant E2E and a11y checks (`test:shell` / `test:e2e` / `test:a11y`).
2. Update `MEMORY.md` (if a decision/gotcha changed) and `TASKS.md` (tick checkboxes only with evidence).
3. Commit in small logical commits and push to `origin/main`.
4. Report the GitHub Actions CI run status/URL and real test counts.
5. Stop and wait for the next instruction.
