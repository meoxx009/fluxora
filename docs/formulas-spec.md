# Formula Specification — FLUXORA (Extracted Verbatim)

> **Status:** Spec extracted from `PRD.md` and `ARCHITECTURE.md` (Prompt 1c); all **27** decisions **RESOLVED** in §5 Decisions (Prompts 5A + Decision 27).  
> **Rules:** No formula code and no Excel file yet. `docs/formulas-spec.md` §5 Decisions governs where it differs from `PRD.md` or `ARCHITECTURE.md` (see `MEMORY.md` D23–D24). `RULES.md` always takes highest precedence.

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

---

## 5. Decisions (Prompt 5A — All 26 Ambiguities RESOLVED)

**Shared definitions:**
- `fee = P × feePct` (₹ per unit)
- `CM = P − C − fee` (₹ per unit)
- `r = returnRate` (decimal, `0 ≤ r ≤ 1`)
- `L = returnLoss` (total ₹ lost on one returned order)
- `netPerOrder = (1 − r) × CM − r × L` (₹ per order placed)

| # | Status | Decision (verbatim from team answers) |
|---|---|---|
| 1 | **RESOLVED** | One formula everywhere (`FR-FIN`): `Profit = Orders × (1 − r) × CM − Orders × r × L − F − A`. It lives in one function in `finance.ts`, and `simulator.ts` imports it. `L` is the total Rs lost on one returned order: outbound and return shipping, unrefunded payment fee, and the cost of stock that cannot be resold. |
| 2 | **RESOLVED** | Cash runway is not in the MVP. Do not build it. |
| 3 | **RESOLVED** | `Payback (months) = I / MonthlyProfit`. `Break-even month = ceil` of that value. If `MonthlyProfit <= 0`, show `"Not reached at this setup"`. |
| 4 | **RESOLVED** | User-entered line items, no default % split. One-time costs only: opening inventory, packaging, website and branding, registration and legal, other. `I =` their sum. Monthly `F` and `A` are not in `I` because `MonthlyProfit` already subtracts them. |
| 5 | **RESOLVED** | `Margin % = CM / P`, labelled `"Contribution margin %"`. |
| 6 | **RESOLVED** | Yes: `returned = orders × returnRate`. |
| 7 | **RESOLVED** | Yes: `fee = P × feePct`, in Rs per unit. |
| 8 | **RESOLVED** | Payment fees on returned orders are treated as not refunded and counted inside `L`. `feePct` is one blended rate entered by the user, including any COD cost. |
| 9 | **RESOLVED** | `P0` is the price saved in Finance Planner. It is read-only in the Simulator; sliders change only `P`. |
| 10 | **RESOLVED** | `returnRate` `min 0.05`, `mode 0.08`, `max 0.15`. Label `"Assumption"`. |
| 11 | **RESOLVED** | Store decimals (`0.025`). Convert only at input and display. |
| 12 | **RESOLVED** | No rounding in intermediate steps. Round only for display. |
| 13 | **RESOLVED** | `BreakEvenOrders = ceil((F + A) / netPerOrder)`, counting orders placed before returns. Use a `1e-9` tolerance before `ceil`. |
| 14 | **RESOLVED** | Rs to the nearest rupee with Indian grouping, margin % 1 decimal, probability whole %, Payback 1 decimal, Break-even month whole number. |
| 15 | **RESOLVED** | `orders = max(0, orders0 × (P / P0)^(−elasticity))`. No upper cap. |
| 16 | **RESOLVED** | Mulberry32, default `seed 42`. Save the seed with each simulation. |
| 17 | **RESOLVED** | Linear interpolation, same as Excel `PERCENTILE.INC`. |
| 18 | **RESOLVED** | Same formula as 13, using the current scenario's `P, C, F, A` and the mode of `returnRate`. Not an average over runs. |
| 19 | **RESOLVED** | Only the sampled inputs: `CPC`, `conversionRate`, `returnRate`, `elasticity`. Low/high = that input's P10/P90 from the closed-form triangular quantile, others at mode. Rank by `\|high − low\|` of profit. At `P = P0` elasticity has zero swing, which is correct. |
| 20 | **RESOLVED** | Price, ad budget and cost scenarios are % changes from baseline. Demand drop multiplies `orders0` by `(1 − drop)`. |
| 21 | **RESOLVED** | If `CM <= 0`, show the `FR-FIN` `"not viable at this price"` message. If `CM > 0` but `netPerOrder <= 0`, show `"Not viable with these returns: returns wipe out the margin."` In both cases hide break-even and still show profit. Same messages in both modules. |
| 22 | **RESOLVED** | Reject with an inline error: `P <= 0`, `P0 <= 0`, `CPC <= 0` when `A > 0`, negative `A, F, C, L, I` or `organic`, `feePct` or `conversionRate` outside `0` to `1`. If `A = 0`, paid traffic is `0` and `CPC` is ignored. `Orders = 0` gives `Profit = -F - A`. `I = 0` shows payback `"n/a"`. |
| 23 | **RESOLVED** | `0 <= returnRate <= 1`, reject anything outside. `returnRate = 1` is allowed with a warning. |
| 24 | **RESOLVED** | `min = mode = max` returns that value. `min > mode` or `mode > max` is a validation error. |
| 25 | **RESOLVED** | `elasticity >= 0`, and `0` is allowed. Reject negatives. |
| 26 | **RESOLVED** | Keep `ARCHITECTURE.md` §6 message names (`type: 'run'`, `type: 'result'`) and add `type: 'error'`: `{ type: 'run', id, inputs, seed }`, `{ type: 'result', id, stats }`, `{ type: 'error', id, code, message, fields }`. Latest `id` wins; ignore older results. Debounce sliders by `150 ms`. |
| 27 | **RESOLVED** | `orders0 = (A / CPC + organicVisits) × conversionRate` (`A = 0` means paid traffic `0`). Finance has no user-typed expected orders. Simulator uses the Finance value of `CPC`, `conversionRate`, and `returnRate` as `mode`; the user sets only `min` and `max`; `mode` is never stored twice. With `min = mode = max`, Simulator must equal Finance. |

---

## 6. Shared Field Names (Excel `docs/formulas-reference.xlsx` ↔ TypeScript types)

Both `docs/formulas-reference.xlsx` and `apps/web/lib/{finance,simulator}.ts` must use these exact field names. Percentages are stored as decimals (Decision 11). `expectedMonthlyOrders` is removed (Decision 27); `CPC`, `conversionRate`, and `returnRate` live once as Finance point values and serve as Simulator `mode`.

### Finance inputs (`FinanceInputs`)
| Field name | Unit / format | Notes |
|---|---|---|
| `sellingPriceP` | INR / unit (`> 0`) | `P` (read-only baseline `P0` in Simulator) |
| `unitCostC` | INR / unit (`>= 0`) | `C` (COGS + packaging + shipping) |
| `feePct` | decimal (`0..1`) | Blended payment fee including COD |
| `returnRate` | decimal (`0..1`) | Point rate `r` (also serves as Simulator `mode`) |
| `returnLossL` | INR / returned order (`>= 0`) | `L` (outbound + return shipping, unrefunded fee, unsellable stock) |
| `fixedCostsF` | INR / month (`>= 0`) | `F` |
| `adSpendA` | INR / month (`>= 0`) | `A` (`0` means paid traffic `0`, `cpc` ignored) |
| `cpc` | INR / click (`> 0` when `A > 0`) | Point CPC (also serves as Simulator `mode`) |
| `organicVisits` | visits / month (`>= 0`) | Non-paid monthly visits |
| `conversionRate` | decimal (`0..1`) | Point conversion rate (also serves as Simulator `mode`) |
| `startupOpeningInventoryInr` | INR (`>= 0`) | One-time startup line item |
| `startupPackagingInr` | INR (`>= 0`) | One-time startup line item |
| `startupWebsiteBrandingInr` | INR (`>= 0`) | One-time startup line item |
| `startupRegistrationLegalInr` | INR (`>= 0`) | One-time startup line item |
| `startupOtherInr` | INR (`>= 0`) | One-time startup line item |

### Finance outputs (`FinanceOutputs`)
| Field name | Unit / format | Notes |
|---|---|---|
| `initialInvestmentI` | INR | Sum of the 5 one-time startup line items |
| `paidTraffic` | visits / month | `A > 0 ? A / cpc : 0` |
| `traffic` | visits / month | `paidTraffic + organicVisits` |
| `orders0` | orders / month | `traffic × conversionRate` (Decision 27; no intermediate rounding) |
| `paymentFeePerUnit` | INR / unit | `P × feePct` |
| `contributionMargin` | INR / unit | `CM = P − C − fee` |
| `contributionMarginPct` | decimal | `CM / P` (display label: `"Contribution margin %"`) |
| `netPerOrder` | INR / order | `(1 − r) × CM − r × L` |
| `breakEvenOrders` | whole orders \| `null` | `ceil((F + A) / netPerOrder)` with `1e-9` tolerance; `null` when hidden |
| `monthlyProfit` | INR / month | `orders0 × (1 − r) × CM − orders0 × r × L − F − A` |
| `paybackMonths` | months \| `null` | `I / monthlyProfit`; `null` when `monthlyProfit <= 0` or `I === 0` |
| `paybackDisplayState` | `"reached" \| "not_reached" \| "not_applicable"` | Drives `"Not reached at this setup"` / `"n/a"` |
| `breakEvenMonth` | whole months \| `null` | `ceil(paybackMonths)`; `null` when `paybackMonths === null` |
| `viabilityStatus` | `"viable" \| "not_viable_price" \| "not_viable_returns"` | Shared messages (Decision 21) |
| `startupBudgetBreakdown` | `{ openingInventory, packaging, websiteBranding, registrationLegal, other, total }` | One-time costs only |

### Simulator inputs (`SimulatorInputs`)
Mode values for `cpc`, `conversionRate`, and `returnRate` come directly from `FinanceInputs` — **never duplicated** inside Simulator range objects (Decision 27).
| Field name | Unit / format | Notes |
|---|---|---|
| `baselinePriceP0` | INR / unit (`> 0`) | Read-only from Finance Planner (`sellingPriceP`) |
| `sellingPriceP` | INR / unit (`> 0`) | Scenario price (`P`) |
| `unitCostC` | INR / unit (`>= 0`) | Scenario unit cost (`C`) |
| `feePct` | decimal (`0..1`) | Blended payment fee |
| `returnLossL` | INR / returned order (`>= 0`) | `L` |
| `fixedCostsF` | INR / month (`>= 0`) | `F` |
| `adSpendA` | INR / month (`>= 0`) | `A` |
| `organicVisits` | visits / month (`>= 0`) | `organicVisits` |
| `demandDropPct` | decimal (`0..1`) | Multiplies `orders0` by `(1 − demandDropPct)` |
| `cpc` | INR / click | Point value from Finance (= mode; ignored when `adSpendA === 0`) |
| `cpcBounds` | `{ min, max }` (INR) | User sets min & max only; mode = `cpc` |
| `conversionRate` | decimal (`0..1`) | Point value from Finance (= mode) |
| `conversionRateBounds` | `{ min, max }` (decimal `0..1`) | User sets min & max only; mode = `conversionRate` |
| `returnRate` | decimal (`0..1`) | Point value from Finance (= mode) |
| `returnRateBounds` | `{ min, max }` (decimal `0..1`) | User sets min & max only; mode = `returnRate` |
| `elasticityDist` | `{ min, mode, max }` (`>= 0`) | Simulator-only input; full triangular tuple |
| `seed` | integer | Default `42` (Mulberry32) |
| `runs` | integer | Default `5000` |

### Simulator outputs (`SimulatorOutputs`)
| Field name | Unit / format | Notes |
|---|---|---|
| `p10Profit` | INR | `PERCENTILE.INC` 10th percentile (`"Worst*"`) |
| `p50Profit` | INR | `PERCENTILE.INC` 50th percentile (`"Likely"`) |
| `p90Profit` | INR | `PERCENTILE.INC` 90th percentile (`"Best*"`) |
| `probProfitPositive` | decimal (`0..1`) | Share of runs with `profit > 0` |
| `breakEvenOrders` | whole orders \| `null` | Decision 13/18 formula at scenario `P, C, F, A` and `returnRateDist.mode` |
| `viabilityStatus` | `"viable" \| "not_viable_price" \| "not_viable_returns"` | Same rules/messages as Finance (Decision 21) |
| `tornado` | `Array<{ input: "cpc" \| "conversionRate" \| "returnRate" \| "elasticity"; lowProfit: number; highProfit: number; swing: number }>` | Sorted descending by `swing = \|highProfit − lowProfit\|` |
| `seed` | integer | Saved with simulation |
| `runs` | integer | Saved with simulation |
| `warnings` | `string[]` | e.g., warning when `returnRate === 1` |

*(No cash runway field — excluded from MVP per Decision 2.)*
