# Formula Specification — FLUXORA (Extracted Verbatim)

> **Status:** Spec extracted from `PRD.md` and `ARCHITECTURE.md` only (Prompt 1c).  
> **Rules:** No code written, no numbers computed, and no ambiguities resolved here. Open questions are listed in §4 for the team to decide before Phase 1 (`T1.6`, `T1.1`, `T1.2`).

---

## 1. Finance Planner (`FR-FIN` — verbatim from `PRD.md`)

### Source text (verbatim)
```text
### FR-FIN Finance Planner (client-side)
Inputs: selling price P, unit variable cost C (COGS + packaging + shipping), payment fee %, return rate r,
monthly fixed costs F, monthly ad spend A, initial investment I, expected monthly orders.
Outputs: contribution margin/unit, margin %, break-even units, break-even month,
monthly profit, payback period, total startup budget breakdown.
```
```text
CM = P − C − (P × fee%)
BreakEvenUnits = (F + A) / CM        (if CM ≤ 0 → show "not viable at this price")
MonthlyProfit  = Orders × (1−r) × CM − Orders × r × returnLoss − F − A
Payback (months) = I / MonthlyProfit (if profit ≤ 0 → "not reached")
```
```text
- AC: results match the reference Excel (docs/formulas-reference.xlsx) within ±0.5%.
```

### Formula-by-formula inputs, units & outputs

| Formula / Output | Verbatim expression | Required inputs (doc symbol → `apps/web/content/demo.ts` label) | Output field & stated unit | Rounding rule in docs |
|---|---|---|---|---|
| Contribution margin / unit | `CM = P − C − (P × fee%)` | `P` → `Selling price / unit` (₹)<br>`C` → `Landed unit cost` (₹)<br>`fee%` → `Payment gateway fee` (%) | `CM` (contribution margin/unit, ₹) | Not specified |
| Margin % | *(no formula written in `PRD.md`)* | See §4 Ambiguities | `margin %` (%) | Not specified |
| Break-even units | `BreakEvenUnits = (F + A) / CM` (if `CM ≤ 0` → show `"not viable at this price"`) | `F` → `Fixed monthly costs` (₹)<br>`A` → `Monthly ad budget` (₹)<br>`CM` (derived) | `BreakEvenUnits` (units) | Not specified |
| Break-even month | *(no formula written in `PRD.md`)* | See §4 Ambiguities | `break-even month` | Not specified |
| Monthly profit | `MonthlyProfit = Orders × (1−r) × CM − Orders × r × returnLoss − F − A` | `Orders` → `Expected monthly orders` (orders)<br>`r` → `Return rate` (%)<br>`CM` (derived)<br>`returnLoss` → `Return loss / order` (₹)<br>`F` → `Fixed monthly costs` (₹)<br>`A` → `Monthly ad budget` (₹) | `MonthlyProfit` (₹) | Not specified |
| Payback period | `Payback (months) = I / MonthlyProfit` (if `profit ≤ 0` → `"not reached"`) | `I` → `Initial budget` (₹)<br>`MonthlyProfit` (derived) | `Payback` (months) | Not specified |
| Total startup budget breakdown | *(no formula written in `PRD.md`)* | See §4 Ambiguities | `total startup budget breakdown` | Not specified |
| Cash runway | *(not mentioned in `PRD.md` or `ARCHITECTURE.md`)* | See §4 Ambiguities | *(not defined in docs)* | Not specified |

*(Note: `apps/web/content/demo.ts` currently stores formatted display strings with human-readable labels, not programmatic numeric field keys.)*

---

## 2. Decision Simulator & Monte Carlo (`FR-SIM` — verbatim from `PRD.md`)

### Source text (verbatim)
```text
### FR-SIM Decision Simulator (client-side, hero)
Scenarios: price change, ad budget change, cost change, demand drop, (new product = Phase 2).
Model:
```
```text
traffic   = A / CPC + organic
orders0   = traffic × conversionRate
demandAdj = (P / P0) ^ (−elasticity)
orders    = orders0 × demandAdj
netUnits  = orders × (1 − returnRate)
profit    = netUnits × (P − fee) − orders × C − returned × returnLoss − A − F
```
```text
- Monte Carlo: N = 5,000 runs, triangular distributions (min, mode, max) for
  conversionRate, CPC, returnRate, elasticity. Seeded PRNG (reproducible).
- Output: P10 "Worst*", P50 "Likely", P90 "Best*", probability of profit > 0, break-even units.
  *Footnote always: "Worst/Best = 10th/90th percentile, not absolute extremes."
- All assumptions visible and editable; defaults labelled "Assumption".
- Sensitivity (tornado) chart: which input moves profit most.
- Scenario compare (Base vs up to 3 scenarios), saved per idea.
- Runs in a Web Worker. AC: slider change → updated chart < 100 ms on a mid-range laptop.
- The term "Monte Carlo" appears only in "How this works" details, not as a headline.
```

### Architecture constraints (verbatim from `ARCHITECTURE.md` §3 & §6)
```text
**Single-source rule:** simulation formulas exist ONLY in `apps/web/lib/simulator.ts`.
Backend never recomputes them. Results are saved to `simulations` and read by the PDF service.
```
```text
- Simulator worker: `workers/sim.worker.ts` with message protocol `{type:'run', inputs, seed}` → `{type:'result', stats}`.
```

### Formula-by-formula inputs, units & outputs

| Step / Output | Verbatim expression | Required inputs (doc symbol → `apps/web/content/demo.ts` label) | Output field & stated unit | Rounding rule in docs |
|---|---|---|---|---|
| Paid + organic traffic | `traffic = A / CPC + organic` | `A` → `Monthly ad budget` (₹)<br>`CPC` → `Cost per click (CPC)` (`min / mode / max`, ₹)<br>`organic` → `Organic monthly visits` (visits) | `traffic` (visits) | Not specified |
| Base orders | `orders0 = traffic × conversionRate` | `traffic` (derived)<br>`conversionRate` → `Conversion rate` (`min / mode / max`, %) | `orders0` (orders) | Not specified |
| Price demand adjustment | `demandAdj = (P / P0) ^ (−elasticity)` | `P` → `Selling price / unit` (₹)<br>`P0` → *(not explicitly separate in `demo.ts`)*<br>`elasticity` → `Price elasticity` (`min / mode / max`) | `demandAdj` (dimensionless multiplier) | Not specified |
| Adjusted orders | `orders = orders0 × demandAdj` | `orders0` (derived)<br>`demandAdj` (derived) | `orders` (orders) | Not specified |
| Net kept units | `netUnits = orders × (1 − returnRate)` | `orders` (derived)<br>`returnRate` → `Return rate` (single value in `demo.ts`, %) | `netUnits` (units) | Not specified |
| Profit | `profit = netUnits × (P − fee) − orders × C − returned × returnLoss − A − F` | `netUnits` (derived)<br>`P` → `Selling price / unit` (₹)<br>`fee` → `Payment gateway fee` (%)<br>`orders` (derived)<br>`C` → `Landed unit cost` (₹)<br>`returned` → *(not defined with an explicit formula line in `PRD.md`)*<br>`returnLoss` → `Return loss / order` (₹)<br>`A` → `Monthly ad budget` (₹)<br>`F` → `Fixed monthly costs` (₹) | `profit` (₹) | Not specified |

### Monte Carlo spec (from `PRD.md`)
- **Run count:** `N = 5,000 runs`
- **Distributions:** `triangular distributions (min, mode, max)` for:
  - `conversionRate`
  - `CPC`
  - `returnRate`
  - `elasticity`
- **Randomness:** `Seeded PRNG (reproducible)`
- **Outputs:**
  - `P10` (`"Worst*"`)
  - `P50` (`"Likely"`)
  - `P90` (`"Best*"`)
  - `probability of profit > 0`
  - `break-even units`
  - `tornado` sensitivity chart (`which input moves profit most`)
  - Required footnote: `"Worst/Best = 10th/90th percentile, not absolute extremes."`
- **Performance target:** `slider change → updated chart < 100 ms on a mid-range laptop`
- **Execution boundary:** `workers/sim.worker.ts`, `{type:'run', inputs, seed}` → `{type:'result', stats}`

---

## 3. Input Field Coverage Check (`apps/web/content/demo.ts`)

| Concept in `PRD.md` | Present in `apps/web/content/demo.ts`? | Notes |
|---|---|---|
| `P` (selling price) | Yes (`Selling price / unit`) | Display string, single value |
| `P0` (baseline selling price) | Implicit / not separate | Not given as its own field |
| `C` (unit variable cost: COGS + packaging + shipping) | Yes (`Landed unit cost`) | Single combined value; sub-components not broken out |
| `fee%` / `fee` (payment fee) | Yes (`Payment gateway fee`) | Listed as `%`, not ₹ |
| `r` / `returnRate` | Yes (`Return rate`) | Single value only — no `min / mode / max` range |
| `returnLoss` | Yes (`Return loss / order`) | Single value |
| `F` (monthly fixed costs) | Yes (`Fixed monthly costs`) | Single value |
| `A` (monthly ad spend) | Yes (`Monthly ad budget`) | Single value |
| `I` (initial investment) | Yes (`Initial budget`) | Single value |
| `Orders` (expected monthly orders) | Yes (`Expected monthly orders`) | Single value |
| `organic` (organic traffic) | Yes (`Organic monthly visits`) | Single value |
| `CPC` (`min, mode, max`) | Yes (`Cost per click (CPC)`) | Formatted range string |
| `conversionRate` (`min, mode, max`) | Yes (`Conversion rate`) | Formatted range string |
| `elasticity` (`min, mode, max`) | Yes (`Price elasticity`) | Formatted range string |
| `returned` | No explicit formula or field | Assumed meaning ambiguous — see §4 |
| `demand drop` scenario parameter | No | Not present in `demo.ts` |
| `seed` default | No | Not present in `demo.ts` or `PRD.md` |

---

## 4. AMBIGUITIES — Questions for the Team (Do NOT Resolve in Code Until Decided)

### A. Conflict between Finance Planner and Simulator return handling
1. **Do returned orders incur landed unit cost `C`?**
   - `FR-FIN`: `MonthlyProfit = Orders × (1−r) × CM − Orders × r × returnLoss − F − A` (where `CM = P − C − P × fee%`), which charges `C` **only** on non-returned orders `Orders × (1−r)`.
   - `FR-SIM`: `profit = netUnits × (P − fee) − orders × C − returned × returnLoss − A − F`, which charges `C` on **all** `orders` (both kept and returned).
   - Which model is canonical (or is returned inventory assumed unsellable / partially recoverable)? Should `FR-FIN` and `FR-SIM` use the exact same profit equation so they never disagree at the same point inputs?

### B. Missing formulas referenced in `PRD.md` or prompts
2. **Cash runway:** How should cash runway (months) be defined (not present in `PRD.md` or `ARCHITECTURE.md`)?
3. **Break-even month:** Is this monthly order break-even, cumulative payback month (`ceil(I / MonthlyProfit)`), or a multi-month ramp curve?
4. **Total startup budget breakdown:** Which line items compose it, and do they come from user inputs or default % splits?
5. **Margin %:** Is `margin %` defined as `CM / P`, `CM / (P − fee)`, or `MonthlyProfit / revenue`?
6. **Definition of `returned`:** Is `returned` strictly `orders − netUnits` (i.e. `orders × returnRate`)?

### C. Units, payment fees & baseline price `P0`
7. **Meaning of `fee` in `FR-SIM`:** `FR-FIN` writes `P × fee%`, whereas `FR-SIM` writes `netUnits × (P − fee)`. Is `fee` in `FR-SIM` equal to `P × fee%` (₹ per kept unit)?
8. **Gateway fees on returned orders:** Is the payment gateway fee refunded on returned orders (as implied by `netUnits × (P − fee)`), or retained by the gateway on all gross `orders`? (And how does COD affect `fee%`?)
9. **Baseline price `P0`:** Is `P0` always the initial Finance Planner selling price before slider adjustments, or an editable separate input?
10. **Returns distribution in `demo.ts`:** `PRD.md` says `returnRate` uses a triangular `(min, mode, max)` distribution, but `demo.ts` only lists a single `8%` value. What `(min, mode, max)` defaults should `demo.ts` carry?
11. **Unit conversion for `%` inputs:** Confirm whether `fee%`, `r`/`returnRate`, and `conversionRate` are stored internally as decimals (`0.025`, `0.08`, `0.022`) or percentages (`2.5`, `8`, `2.2`).

### D. Rounding rules & order of operations
12. **Rounding of unit/order counts:** Should `traffic`, `orders0`, `orders`, `netUnits`, and `returned` remain floating-point through intermediate steps, or be rounded at each step?
13. **`BreakEvenUnits` rounding:** Should break-even units be rounded up (`ceil`, whole units needed to avoid a loss), nearest integer, or kept fractional?
14. **Currency & display rounding:** Nearest ₹ (`0` decimals) or paise (`2` decimals)? How many decimals for `margin %`, `probability of profit > 0`, and `Payback (months)`?
15. **Order of operations with `demandAdj`:** Confirm `demandAdj = (P / P0) ^ (−elasticity)` applies directly to `orders0`, and confirm whether `orders` is clamped (e.g., `≥ 0`) or capped.

### E. Monte Carlo, PRNG, percentiles & sensitivity (tornado)
16. **PRNG algorithm & default seed:** Which seeded PRNG algorithm should be used (e.g., Mulberry32, SFC32, xorshift), and what is the default seed (if any)?
17. **Percentile definition:** Linear interpolation (e.g., Excel `PERCENTILE.INC`) vs nearest-rank vs midpoint?
18. **Simulator `break-even units` output:** Should `FR-SIM`'s reported `break-even units` use point/mode values, the mean/median across the 5,000 runs, or `FR-FIN`'s formula?
19. **Tornado sensitivity method:**
    - Which inputs are included (only the 4 sampled inputs: `conversionRate`, `CPC`, `returnRate`, `elasticity`, or also `P`, `C`, `A`, `F`, `organic`, `returnLoss`)?
    - What range defines `low` and `high` (each input's `min`/`max`, its `P10`/`P90`, or a fixed `±%` swing) while holding all other inputs at mode/base?
    - How is ranking determined (`|high − low|` spread)?
20. **Scenario definitions:** For `price change`, `ad budget change`, `cost change`, and `demand drop`:
    - Are changes specified as `%` deltas, absolute ₹ deltas, or target values?
    - Does `"demand drop"` apply a multiplier to `orders0`, `orders`, `traffic`, or `conversionRate`?

### F. Edge cases & validation boundaries
21. **`CM ≤ 0`:** Confirmed in `FR-FIN` (`"not viable at this price"`). What should `FR-SIM` display if `P − fee − C ≤ 0`?
22. **Zero/negative denominators & inputs:**
    - `CPC ≤ 0` in `A / CPC`
    - `P ≤ 0` or `P0 ≤ 0` in `(P / P0) ^ (−elasticity)`
    - `A < 0`, `F < 0`, `C < 0`, `organic < 0`, `Orders = 0`, `I ≤ 0`
23. **`returnRate` bounds:** What happens if `returnRate = 1` (100% returns → `netUnits = 0`), or `returnRate < 0` / `> 1`?
24. **Triangular distribution edge cases:** What if `min == mode == max` (degenerate deterministic point) or `min > mode` / `mode > max`?
25. **`elasticity` bounds:** Is `elasticity = 0` allowed (perfectly inelastic demand)? Are negative elasticities rejected?
26. **Worker protocol details (`ARCHITECTURE.md` §6):** What error payload shape should `workers/sim.worker.ts` return on invalid inputs, and should in-flight runs be cancelled/debounced?
