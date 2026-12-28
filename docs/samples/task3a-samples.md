# Task 3a-fix3 / 3a-fix4 Quant Sample Questions & Full Option Audit

Generated deterministically from `supabase/functions/_shared/quant/registry.ts` and `sanitize.ts` using per-topic seeds (`8209`–`12161`). All arithmetic uses exact integer/rational math (`rational.ts`), zero `'calculation_slip'` string literals appear in `topics/*.ts`, every normalized rationale template maps to a single mistake tag across `2,000` seeds per topic, and every emitted `calculation_slip` rationale encodes exact intermediate operands verified by automated recomputation.

## 1. Task 3a-fix3 Option Audit Table (Before → After)

| Topic | Difficulty | Option / Pattern | Previous Tag (pre-3a-fix3) | Audited Tag (3a-fix3) | Reason |
| --- | --- | --- | --- | --- | --- |
| `percentages` | easy / medium / hard | Direct decimal/percentage slips without shared helpers | `calculation_slip` (ad-hoc / arbitrary fallbacks) | `calculation_slip` (`digit_swap` / `dropped_carry` / `place_value` / `wrong_last_step`) or `wrong_formula` | Enforced `topics/*.ts` source guard and `[0.5x, 1.8x]` / `<= 40pp` believability bounds via shared helpers in `distractors.ts`. |
| `percentages` | medium | Subtracted percentage directly as rupees (`final - p`, e.g. `₹5,350`) | `trap` | `wrong_formula` | Applying the percentage number as currency is a formula/unit error; symmetric `final × (1 - p/100)` (`₹2,700`) remains the `trap`. |
| `profit-and-loss` | hard | `2×lossPct% loss` / `p% loss` fallbacks (`2% loss`, `10% loss`) | Mixed / fallback `calculation_slip` | `wrong_formula` (and `0%` = `trap`, `lossPct% profit` = `misread`) | Doubling `p²/100` or echoing the raw item rate `p%` is an incorrect loss formula, not an arithmetic slip. |
| `discount` | easy / medium / hard | Non-slip arithmetic/discount errors (e.g. `÷(1+d)`, `d1×d2` sign slip `19% profit`) | `calculation_slip` (inline literals) | `wrong_formula` or shared `makeWrongLastStepSlip` / `makePlaceValueSlip` / `makeDigitSwapSlip` | Formula inverses retagged `wrong_formula`; sign slip (`+m×d/100`) and decimal shifts use shared validated helpers. |
| `simple-interest` | easy | `t-yr CI`, `1-yr SI`, and `R + T` (`₹1,760`, `₹800`, `₹880`) | Mixed `trap` / `calculation_slip` / `wrong_formula` | `wrong_formula` (true `t`-yr CI, `1-yr SI`, `R+T`), `misread` (Amount) | Removed ad-hoc slip/trap overrides on easy; true same-period CI, single-year SI, and `R+T` formula misuse sit cleanly under `wrong_formula`. |
| `simple-interest` | hard | `60 years` fallback on `k1=3, k2=9, T1=12` and `2x/4x` collisions | `calculation_slip` (`off by N` / `60 years` fallback) | `misread` (`k2×T1/(k1-1)`, e.g. `54 years`), `trap` (`k2×T1` / `4×T1`), shared carry/swap slip | Removed arbitrary `60 years` fallback; restricted `(k1=2,k2=4)` `T1` to `{8,12,14,15,16}` so real carry/swap slips exist and zero options duplicate. |
| `compound-interest` | medium / hard | Un-halved half-yearly rate, omitted `r³` term (`₹5,940`), 2-yr CI (`₹3,780`) | `calculation_slip` (`unhalved`, `missingCubic`, `extraInterest`) | `wrong_formula` (`unhalved`, `missingCubic`, SI); `trap` (`1 period`, `2-yr CI`) | Omitting the `r³` term or forgetting to halve the rate is a compounding-formula error; stopping early (1 period / 2 yr) is a step-count `trap`. |
| `ratio-and-proportion` | easy / hard | `total - unit`, `(a+b)×m` sum, manual swaps/dropped carries | `calculation_slip` (manual + fallbacks) | `wrong_formula` (`total - unit`), `misread` (`(a+b)×m`), shared `makeDroppedCarrySlip` / `makeDigitSwapSlip` | Only validated shared carry/swap helpers emit `calculation_slip`; non-slip fallbacks now carry accurate tags. |
| `ratio-and-proportion` | medium | Adding ratio terms pairwise (`(a+c):(b+d)`, e.g. `8:11`, or `2×redA:redC`) | `calculation_slip` | `wrong_formula` | Adding ratio components instead of multiplying across the shared term is a ratio formula misconception (`wrong_formula`). |
| `averages` | easy | `avg4 + 4×t` (e.g. `44` in prior sample) | `calculation_slip` | Replaced with `makeDigitSwapSlip` / `makeSubtractionBorrowSlip`; fallback `wrong_formula` (`avg4 - t`, `avg4 + 3×t`) | Replaced synthetic `avg4 + 4×t` rule with genuine subtraction borrow (`+10`) or digit transposition on `missing`, bounded within `[0.5x, 1.8x]`. |
| `averages` | medium | `oldAvg + inc + inc×(n+1)` | `calculation_slip` | `wrong_formula` (while `makeDigitSwapSlip` emits believable age swaps <= 120) | Adding total excess to `newAvg` instead of `oldAvg` is a structural equation error (`wrong_formula`). |
| `time-and-work` | easy | `together ÷ 2` (e.g. dividing combined days by 2) | `calculation_slip` | `wrong_formula` | Dividing the combined duration by worker count is a conceptual formula error. |
| `time-and-work` | medium | `60 days` (`a + together`), `24 days` (`together × 2`), `a` (solo time) | `trap` (`a+tog`), `misread` (`tog×2`), `calculation_slip` (`b×2` / `b×3`) | `wrong_formula` (`a+tog`, `tog×2`, `b×2`, `b×3`), `misread` (`a`), shared `makeDigitSwapSlip` (`24 → 42`) | Only reporting `Priya`’s stated solo duration `a` is a genuine `misread`; arithmetic combinations (`a+tog`, `tog×2`) are `wrong_formula`. |
| `time-and-work` | hard | `50 hr` (`fill + drain`), `30 hr` (`drain`), `40 hr` (`fill × 2`) | `misread` (`50 hr`), `trap` (`30 hr`), `calculation_slip` (`40 hr`) | `wrong_formula` (`50 hr`, `40 hr`), `misread` (`30 hr`), shared `makeDigitSwapSlip` | Adding durations (`50 hr`) or doubling inlet time (`40 hr`) are `wrong_formula`; quoting the drain’s stated time (`30 hr`) is `misread`. |
| `speed-time-distance` | easy | `km/h ÷ 2`, `km/h ÷ 6`, `km/h ÷ 3` (`63`, `21`, `42 m/s`) | `calculation_slip` (`÷2`), `misread` (`÷6`), `trap` (`÷3`) | `wrong_formula` (`÷2`, `÷6`, `÷3`, `÷9×5`), shared `makeDigitSwapSlip` (`35 → 53`) | Dividing km/h by a wrong constant factor (`2`, `3`, `6`, `9/5`) is a conversion-factor formula error (`wrong_formula`). |
| `speed-time-distance` | medium | Forgot factor `2` in harmonic mean (`s1×s2/(s1+s2)`, e.g. `10 km/h`) + removed `[15, 75]` | `calculation_slip` (forgot `×2`) | `wrong_formula` (forgot `×2`), `trap` (`(s1+s2)/2`), `misread` (`s2-s1`), shared `makeDigitSwapSlip` | Omitting factor 2 for round-trip distance uses the parallel-combination formula instead of harmonic mean (`wrong_formula`); dropped `[15, 75]` because `swap=52` exceeded `1.8×`. |
| `speed-time-distance` | hard | `tAfterB - m` fallback / `tAfterB × 2` | `calculation_slip` | `misread` (`(dist - k×s2)/(s1+s2)` — gave Train B the head start), fallback `wrong_formula` (`2 × tAfterB`) | Swapping which train left early is a genuine prompt `misread`; `tAfterB - m` arbitrary offset removed. |
| `hcf-and-lcm` | easy / medium / hard | Non-HCF divisor `d1`, `2×lcm` / `2×b`, `lcmAll ÷ 2` | `calculation_slip` | `wrong_formula` (`d1`, `2×lcm`, `2×b`, `lcmAll÷2`), shared `makeDigitSwapSlip` (`lcm` & `b`) | Missing a factor of 2 in prime-power LCM/HCF or stopping early in factor division is `wrong_formula`; adjacent non-zero transpositions use shared `makeDigitSwapSlip`. |
| `profit-and-loss` | easy | `25 × 36` giving `₹4,350` (`dropped_carry`) | `calculation_slip:dropped_carry` (2-digit `factor=25`) | `calculation_slip:place_value` (`₹3,690`, factor `0.1×`) | Task `3a-fix4`: `makeDroppedCarrySlip` now enforces single-digit multipliers (`2..9`); `25 × 36` falls back cleanly to `0.1×` place-value shift (`3600 + 90 = 3690`). |
| `discount` | hard | `-m×d/100` interaction-only option when `m - d = m×d/100` | `misread` | `wrong_formula` | Task `3a-fix4`: omitting `(m - d)` is a formula error, aligned with `percentages` hard and positive `m×d/100` variant. |

## 2. Tag Distribution Across 300 Runs per Topic (100 Seeds × 3 Difficulties)

| Topic | `wrong_formula` | `calculation_slip` | `misread` | `trap` | Shared `slipKind`s Observed |
| --- | ---: | ---: | ---: | ---: | --- |
| `percentages` | 314 | 194 | 227 | 165 | `digit_swap`, `place_value`, `dropped_carry`, `wrong_last_step` |
| `profit-and-loss` | 392 | 102 | 244 | 162 | `digit_swap`, `place_value`, `dropped_carry` |
| `discount` | 380 | 141 | 222 | 157 | `place_value`, `digit_swap`, `wrong_last_step` |
| `simple-interest` | 392 | 84 | 250 | 174 | `digit_swap`, `dropped_carry` |
| `compound-interest` | 375 | 135 | 189 | 201 | `digit_swap` |
| `ratio-and-proportion` | 313 | 118 | 240 | 229 | `dropped_carry`, `digit_swap` |
| `averages` | 301 | 144 | 229 | 226 | `digit_swap`, `wrong_last_step` |
| `time-and-work` | 524 | 60 | 245 | 71 | `digit_swap` |
| `speed-time-distance` | 470 | 54 | 197 | 179 | `digit_swap` |
| `hcf-and-lcm` | 359 | 67 | 244 | 230 | `digit_swap` |

## 3. All 30 Sample Questions (10 Topics × 3 Difficulties)

---

### percentages

#### EASY — Seed `8209` (45s · sanity 3/3)

**Stem:** If a monthly utility bill of ₹1,400 increases by 30%, what is the new total?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹1,640 | `calculation_slip` (`digit_swap`, believable: yes) | Transposed two non-zero digits in the 30% increase before adding to the base: swapped digits 4 and 2 in 420 → 240 (1400 + 240 = 1640). |
| B | ₹2,366 | `wrong_formula` | Compounded the 30% increase twice instead of applying it once. |
| **C** | **₹1,820** | **CORRECT** | Increase = 30% of ₹1,400 = ₹420. New total = ₹1,400 + ₹420 = ₹1,820. |
| D | ₹2,000 | `wrong_formula` | Divided by (1 - 30/100) instead of multiplying by (1 + 30/100). |

#### MEDIUM — Seed `8353` (60s · sanity 2/3)

**Stem:** After a 50% increase, a courier contract becomes ₹5,400. What was it before the increase?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹2,700 | `trap` | Symmetric-percentage trap: subtracted 50% from the new value instead of dividing by (1 + 50/100). |
| B | ₹5,350 | `wrong_formula` | Subtracted the percentage number (50) directly as rupees instead of reversing 50%. |
| C | ₹7,200 | `misread` | Added the increase again instead of working backwards. |
| **D** | **₹3,600** | **CORRECT** | Original = ₹5,400 ÷ (1 + 50/100) = ₹3,600. |

#### HARD — Seed `8467` (90s · sanity 3/3)

**Stem:** A company's monthly active readers rises by 20% in the first month and falls by 20% in the second month. What is the net percentage change across both months?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **4% decrease** | **CORRECT** | Net change = 20 - 20 - (20 × 20)/100 = 4% decrease. |
| B | 8% decrease | `wrong_formula` | Subtracted the p1×p2/100 cross term twice. |
| C | 4% increase | `calculation_slip` (`wrong_last_step`, believable: yes) | Wrong last step: added +(20×20/100) in 20 - 20 + (20×20/100) = 4% increase instead of subtracting. |
| D | No change (0%) | `trap` | Added +p1 and -p2 directly while ignoring the -p1×p2/100 cross term. |

**Honest distractor quality notes:**

- **Medium (`₹5,350`, `₹7,200`)**: `₹7,200` exceeds the post-hike amount `₹5,400` (fails reverse-increase sanity, `2/3` pass), and `₹5,350` (`final - p`) is only ₹50 off ₹5,400—both are quick to eliminate via ballpark intuition, though they accurately model the misread and rupee-unit errors.


---

### profit-and-loss

#### EASY — Seed `8623` (45s · sanity 2/3)

**Stem:** A shopkeeper buys a study table for ₹3,600 and sells it at a 25% profit. What is the selling price?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹900 | `misread` | Reported the profit amount instead of the selling price. |
| B | ₹5,625 | `wrong_formula` | Compounded the 25% profit margin twice instead of applying it once. |
| **C** | **₹4,500** | **CORRECT** | Profit = 25% of ₹3,600 = ₹900. Selling price = ₹3,600 + ₹900 = ₹4,500. |
| D | ₹3,690 | `calculation_slip` (`place_value`, believable: yes) | Place-value shift (factor 0.1× on the profit): used 90 instead of 900 (3600 + 90 = 3690). |

#### MEDIUM — Seed `8741` (60s · sanity 2/3)

**Stem:** Selling a printer for ₹3,500 earns a 25% profit on cost price. What was the cost price?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **₹2,800** | **CORRECT** | Cost price = ₹3,500 ÷ (1 + 25/100) = ₹2,800. |
| B | ₹4,200 | `wrong_formula` | Added profit onto selling price instead of solving backwards for cost price. |
| C | ₹2,625 | `trap` | Computed 25% directly on selling price instead of dividing by (1 + 25/100). |
| D | ₹700 | `misread` | Reported the profit earned instead of the cost price. |

#### HARD — Seed `8887` (90s · sanity 3/3)

**Stem:** A reseller sells two devices at ₹1,980 each, gaining 10% on the first and losing 10% on the second. What is the overall percentage result?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 2% loss | `wrong_formula` | Summed the p²/100 loss percentage across both items instead of taking overall net loss %. |
| B | 10% loss | `wrong_formula` | Used the individual rate p% instead of computing p²/100. |
| **C** | **1% loss** | **CORRECT** | Total CP = ₹1,800 + ₹2,200 = ₹4,000, Total SP = ₹3,960. Loss = 1%. |
| D | 1% profit | `misread` | Computed the right p²/100 magnitude but reversed loss into profit. |

**Honest distractor quality notes:**

- **Easy (`₹900`, `₹3,690`) & Medium (`₹700`, `₹4,200`)**: Profit-only `misread` distractors (`₹900`, `₹700`) and forward-add `₹4,200` (> SP) fail scalar price sanity (`2/3` pass each), so strong students mainly choose between the correct price and the remaining two distractors. In Easy (`25%` of `₹3,600`), `₹4,350` was replaced in `3a-fix4` by the exact `0.1×` place-value shift `₹3,690`.


---

### discount

#### EASY — Seed `9013` (45s · sanity 3/3)

**Stem:** A store lists a study chair at a marked price of ₹4,000 and offers a 25% discount. What is the selling price?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹3,900 | `calculation_slip` (`place_value`, believable: yes) | Place-value shift (factor 0.1× on the discount): used 100 instead of 1000 (4000 - 100 = 3900). |
| B | ₹3,200 | `wrong_formula` | Divided marked price by (1 + 25/100) instead of multiplying by (1 - 25/100). |
| **C** | **₹3,000** | **CORRECT** | Discount = 25% of ₹4,000 = ₹1,000. Selling price = ₹4,000 - ₹1,000 = ₹3,000. |
| D | ₹1,000 | `misread` | Reported the discount amount instead of the selling price. |

#### MEDIUM — Seed `9157` (60s · sanity 2/3)

**Stem:** An electronics outlet offers successive discounts of 30% and 10% on an item's marked price. What single discount percentage gives the same final price?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 30% | `wrong_formula` | Took only the larger discount percentage instead of compounding both. |
| **B** | **37%** | **CORRECT** | Equivalent discount = 30 + 10 - (30 × 10)/100 = 37%. |
| C | 63% | `misread` | Reported the remaining payable percentage instead of the discount. |
| D | 20% | `wrong_formula` | Averaged the two discounts instead of compounding them. |

#### HARD — Seed `9293` (90s · sanity 3/3)

**Stem:** A retailer marks a product 40% above its cost price and then gives a 35% discount on the marked price. What is the retailer's net profit or loss percentage?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 19% profit | `calculation_slip` (`wrong_last_step`, believable: yes) | Wrong last step: added +(40×35/100) in 40 - 35 + (40×35/100) = 19% profit instead of subtracting. |
| B | 5% profit | `trap` | Subtracted the discount percentage directly from the markup (40 - 35), ignoring that discount applies to the marked price. |
| **C** | **9% loss** | **CORRECT** | Net % = 40 - 35 - (40 × 35)/100 = 9% loss. |
| D | 26% profit | `wrong_formula` | Applied the 35% discount only to the 40% markup (m - m×d/100) instead of to the full marked price (100 + m). |

**Honest distractor quality notes:**

- **Easy (`₹3,900`)**: Subtracting 0.1× of the discount (`₹100` on `₹4,000`) is easy to spot by rough estimation (~2.5% vs 25%), though it is a real place-value slip.
- **Medium (`20%`)**: Averaging `30%` and `10%` produces `20% < 30%`, failing sanity (`2/3` pass).


---

### simple-interest

#### EASY — Seed `9421` (45s · sanity 3/3)

**Stem:** What is the simple interest on ₹4,000 invested at 20% per annum for 2 years?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹1,760 | `wrong_formula` | Applied the compound interest formula for all 2 years instead of simple interest. |
| B | ₹800 | `wrong_formula` | Calculated 1 year of interest and forgot to multiply by time T. |
| C | ₹880 | `wrong_formula` | Added R and T instead of multiplying R × T in P×R×T/100. |
| **D** | **₹1,600** | **CORRECT** | SI = (P × R × T) / 100 = (4000 × 20 × 2) / 100 = ₹1,600. |

#### MEDIUM — Seed `9551` (60s · sanity 3/3)

**Stem:** A deposit grows to ₹7,700 in 4 years at 10% per annum simple interest. What was the original principal?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹2,200 | `misread` | Reported the interest earned instead of the original principal. |
| B | ₹6,930 | `wrong_formula` | Subtracted only a single year percentage from the total amount. |
| **C** | **₹5,500** | **CORRECT** | Principal = Amount ÷ (1 + 10×4/100) = ₹5,500. |
| D | ₹4,620 | `trap` | Subtracted 40% from the final amount instead of dividing by (1 + RT/100). |

#### HARD — Seed `9697` (90s · sanity 3/3)

**Stem:** At a fixed simple interest rate, a sum becomes 3 times itself in 18 years. In how many total years will it become 5 times itself?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 30 years | `wrong_formula` | Scaled total multiples by (5/3) × T1 instead of using interest multiples (k - 1). |
| **B** | **36 years** | **CORRECT** | Interest grows by 2× principal in 18 years, so 4× principal takes 18 × (4/2) = 36 years. |
| C | 90 years | `trap` | Multiplied T1 directly by 5 (5 × T1) instead of using (5 - 1)/(3 - 1). |
| D | 45 years | `misread` | Misread "becomes 5 times" as gaining 5× interest (5 ÷ 2 × 18 instead of (5 - 1) ÷ 2 × 18). |

**Honest distractor quality notes:**

- All options across Easy/Medium/Hard pass sanity (`3/3`), and Hard eliminates any arbitrary `60 years` fallback while keeping `2x`/`4x` options distinct. Weakest note: **Easy** omits a `trap` candidate when `CI` vs `SI`, `1-yr SI`, and `R + T` all cleanly sit under `wrong_formula` (`trap` appears on Medium and Hard).


---

### compound-interest

#### EASY — Seed `9829` (45s · sanity 3/3)

**Stem:** Find the compound interest on ₹3,000 at 10% per annum for 2 years, compounded annually.

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹3,630 | `misread` | Reported total compound amount instead of compound interest. |
| **B** | **₹630** | **CORRECT** | Amount = 3000 × (1 + 10/100)² = ₹3,630. CI = ₹3,630 - ₹3,000 = ₹630. |
| C | ₹600 | `wrong_formula` | Computed simple interest instead of compound interest. |
| D | ₹300 | `trap` | Computed only 1 year of interest instead of 2. |

#### MEDIUM — Seed `9967` (60s · sanity 3/3)

**Stem:** What is the compound interest on ₹7,500 for 1 year at 12% per annum, compounded half-yearly?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹1,908 | `wrong_formula` | Multiplied periods by 2 without halving the annual 12% rate. |
| **B** | **₹927** | **CORRECT** | Half-yearly rate = 6%, periods = 2. Amount = ₹8,427, CI = ₹927. |
| C | ₹900 | `wrong_formula` | Used simple interest instead of half-yearly compounding. |
| D | ₹450 | `trap` | Stopped after 1 half-year period instead of 2. |

#### HARD — Seed `10111` (90s · sanity 3/3)

**Stem:** Find the compound interest on ₹18,000 at 10% per annum for 3 years, compounded annually.

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **₹5,958** | **CORRECT** | Amount = 18000 × (1 + 10/100)³ = ₹23,958. CI = ₹23,958 - ₹18,000 = ₹5,958. |
| B | ₹5,400 | `wrong_formula` | Used 3-year simple interest instead of compound interest. |
| C | ₹3,780 | `trap` | Stopped at 2 years of compounding instead of 3. |
| D | ₹5,940 | `wrong_formula` | Included 2nd-order terms but omitted the final r³ compounding term. |

**Honest distractor quality notes:**

- **Easy (`₹3,630`)**: Total compound amount exceeds the ₹3,000 principal while the question asks only for interest; easily caught on magnitude check even though all 3 pass `(0, 2P]` sanity.


---

### ratio-and-proportion

#### EASY — Seed `10247` (45s · sanity 2/3)

**Stem:** If a freelance payout of ₹4,200 is divided between two partners in the ratio 7:5, what is the larger share?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | ₹2,100 | `wrong_formula` | Split the total equally instead of using the ratio. |
| B | ₹1,750 | `misread` | Reported the smaller share instead of the larger share. |
| C | ₹700 | `trap` | Reported the difference between the two shares. |
| **D** | **₹2,450** | **CORRECT** | Total parts = 7 + 5 = 12. One part = ₹4,200 ÷ 12 = ₹350. Larger share = 7 × ₹350 = ₹2,450. |

#### MEDIUM — Seed `10391` (60s · sanity 3/3)

**Stem:** In a blended mix, the ratio of component X to Y is 4:7 and Y to Z is 5:3. What is X:Z in simplest form?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **20:21** | **CORRECT** | X:Z = (X/Y) × (Y/Z) = (4/7) × (5/3) = 20/21 = 20:21. |
| B | 21:20 | `misread` | Gave the inverted ratio Z:X instead of X:Z. |
| C | 12:35 | `trap` | Cross-multiplied the outer and inner terms in reverse. |
| D | 4:3 | `wrong_formula` | Combined X and Z directly using outer terms without aligning the middle term Y. |

#### HARD — Seed `10513` (90s · sanity 3/3)

**Stem:** Two numbers are in the ratio 4:5. When 22 is added to each number, the new ratio becomes 6:7. What is the larger original number?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 110 | `wrong_formula` | Multiplied the larger ratio term by the added amount instead of solving for the unit multiplier. |
| B | 44 | `misread` | Reported the smaller original number instead of the larger. |
| **C** | **55** | **CORRECT** | Let the numbers be 4m and 5m. From (4m + 22)/(5m + 22) = 6/7, solving gives m = 11. Larger number = 5 × 11 = 55. |
| D | 77 | `trap` | Reported the larger number after adding the shift. |

**Honest distractor quality notes:**

- **Easy (`₹700`)**: Part difference (`(7-5) × 350`) is `< total/5`, failing easy-split sanity (`2/3` pass).
- **Hard (`110`)**: `5 × 22 = 110` is twice the true answer `55` and easy to falsify by checking `+22` ratio `6:7`.


---

### averages

#### EASY — Seed `10657` (45s · sanity 3/3)

**Stem:** The average of five numbers is 54. Four of the numbers are 44, 70, 49, and 65. What is the fifth number?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 54 | `wrong_formula` | Reported the overall average instead of solving for the missing value. |
| **B** | **42** | **CORRECT** | Total sum = 5 × 54 = 270. Known sum = 228. Fifth number = 270 - 228 = 42. |
| C | 57 | `misread` | Computed the average of the four given numbers instead of finding the fifth. |
| D | 24 | `calculation_slip` (`digit_swap`, believable: yes) | Transposed two digits while subtracting the known sum: swapped digits 4 and 2 in 42 → 24. |

#### MEDIUM — Seed `10789` (60s · sanity 2/3)

**Stem:** The average age of 6 members in a study group is 33 years. When a new member joins, the average age increases by 4 years. What is the age of the new member?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 5 years | `misread` | Treated the average as decreasing instead of increasing. |
| B | 37 years | `trap` | Assumed the newcomer only needed to equal the new average. |
| **C** | **61 years** | **CORRECT** | New total = 7 × (33 + 4) = 259. Old total = 6 × 33 = 198. Newcomer's age = 61 years. |
| D | 57 years | `wrong_formula` | Multiplied the average rise by the old group size instead of the new size. |

#### HARD — Seed `10937` (90s · sanity 3/3)

**Stem:** The average score of 12 students in a quiz was recorded as 43. Later, it was found that a score of 84 was mistakenly entered as 48. What is the correct average score?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **46** | **CORRECT** | Error = 84 - 48 = +36. Change in average = 36 ÷ 12 = +3. Correct average = 43 + 3 = 46. |
| B | 49 | `trap` | Double-counted the correction shift. |
| C | 79 | `misread` | Added the total score error without dividing by the number of entries. |
| D | 64 | `calculation_slip` (`digit_swap`, believable: yes) | Transposed two digits while writing the corrected average: swapped digits 4 and 6 in 46 → 64. |

**Honest distractor quality notes:**

- **Medium (`5 years`)**: Subtracting the deviation sum gives an unrealistic 5-year-old newcomer when average rises (fails `> oldAvg` sanity, `2/3` pass); `57 years` and `37 years` are strong.
- **Hard (`79`)**: Adding raw `+36` score diff shifts the 12-student mean unrealistically far, though still within `[0, 100]`.


---

### time-and-work

#### EASY — Seed `11069` (45s · sanity 2/3)

**Stem:** Aarav can complete an inventory audit in 35 days, and Bhavna can complete the same job in 14 days. Working together, how many days will they take to finish it?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **10 days** | **CORRECT** | Combined rate = 1/35 + 1/14 = 49/490 = 1/10 job/day. So they finish in 10 days. |
| B | 49 days | `wrong_formula` | Added the two individual durations instead of adding daily work rates. |
| C | 4 days | `misread` | Reported days saved relative to the faster worker instead of combined days. |
| D | 7 days | `trap` | Assumed two workers finish in half the faster worker’s days instead of summing rates. |

#### MEDIUM — Seed `11213` (60s · sanity 3/3)

**Stem:** Together, Priya and Vikram can finish a task in 18 days. Priya alone can finish it in 72 days. How many days would Vikram alone take to finish it?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 90 days | `wrong_formula` | Added the combined duration and Priya’s solo duration instead of subtracting rates. |
| **B** | **24 days** | **CORRECT** | Vikram's rate = 1/18 - 1/72 = 1/24 job/day. Therefore Vikram alone takes 24 days. |
| C | 42 days | `calculation_slip` (`digit_swap`, believable: yes) | Transposed two digits while solving for the single worker’s duration: swapped digits 2 and 4 in 24 → 42. |
| D | 54 days | `wrong_formula` | Subtracted the times directly instead of subtracting daily work rates. |

#### HARD — Seed `11353` (90s · sanity 2/3)

**Stem:** An inlet pipe can fill an empty tank in 20 hours, while a drain pipe at the bottom can empty the full tank in 30 hours. If both are open when the tank is empty, how long will it take to fill completely?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 30 hr | `misread` | Reported the drain’s emptying time instead of the net filling time. |
| B | 50 hr | `wrong_formula` | Added the two durations instead of subtracting hourly rates. |
| **C** | **60 hr** | **CORRECT** | Net fill rate = 1/20 - 1/30 = 1/60 tank/hr. Time to fill = 60 hr. |
| D | 12 hr | `wrong_formula` | Added the drain rate to the inlet rate instead of subtracting it. |

**Honest distractor quality notes:**

- **Easy (`49 days`)**: Adding `35 + 14` is slower than the faster worker (`14 days`), failing sanity (`2/3` pass).
- **Hard (`12 hr`)**: Adding inlet and drain rates fills faster than the `20 hr` inlet alone, failing sanity (`2/3` pass); `30 hr` (`misread`) and `50 hr` (`wrong_formula`) are strong.


---

### speed-time-distance

#### EASY — Seed `11491` (45s · sanity 3/3)

**Stem:** If a commuter train travels at a constant speed of 126 km/h, what is its speed in m/s?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 21 m/s | `wrong_formula` | Divided km/h by 6 instead of 3.6 while converting to m/s. |
| B | 70 m/s | `wrong_formula` | Divided by 9 instead of 18 after multiplying by 5. |
| **C** | **35 m/s** | **CORRECT** | Speed in m/s = 126 × 5/18 = 35 m/s. |
| D | 63 m/s | `wrong_formula` | Divided km/h by 2 instead of 3.6 during mental unit conversion. |

#### MEDIUM — Seed `11621` (60s · sanity 2/3)

**Stem:** An express bus travels from city P to city Q at 12 km/h and returns along the same route at 60 km/h. What is the bus's average speed for the entire round trip?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 10 km/h | `wrong_formula` | Forgot the factor of 2 in 2s₁s₂/(s₁ + s₂) for the round trip. |
| B | 36 km/h | `trap` | Took the arithmetic mean (s₁ + s₂)/2 instead of the harmonic mean for equal distances. |
| **C** | **20 km/h** | **CORRECT** | Average speed for equal distances = 2 × 12 × 60 / (12 + 60) = 20 km/h. |
| D | 48 km/h | `misread` | Subtracted the outbound speed from the return speed instead of combining round-trip rates. |

#### HARD — Seed `11777` (90s · sanity 3/3)

**Stem:** Two stations are 420 km apart. Train A leaves the first station toward the second at 40 km/h. 3 hours later, Train B leaves the second station toward the first at 20 km/h. How many hours after Train B departs will the two trains meet?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| A | 6 hr | `misread` | Subtracted Train B’s 3-hour distance instead of Train A’s, swapping which train left early. |
| **B** | **5 hr** | **CORRECT** | In 3 hours, Train A covers 120 km, leaving 300 km. Relative speed = 40 + 20 = 60 km/h. Time = 300 ÷ 60 = 5 hr. |
| C | 15 hr | `trap` | Subtracted speeds as if both trains moved in the same direction. |
| D | 7 hr | `wrong_formula` | Ignored Train A’s 3-hour head start before dividing by the relative speed. |

**Honest distractor quality notes:**

- **Medium (`10 km/h`)**: Dropping factor `2` gives `< 12 km/h`, outside `(s1, s2)` (`2/3` pass); `36 km/h` (`trap`) is strong.
- **Hard (`15 hr`)**: Subtracting speeds implies 900 km remaining after head start, easy to eliminate against `420 km` total distance.


---

### hcf-and-lcm

#### EASY — Seed `11909` (45s · sanity 2/3)

**Stem:** What is the Least Common Multiple (LCM) of 20 and 25?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **100** | **CORRECT** | LCM(20, 25) = (20 × 25) ÷ HCF(20, 25) = 500 ÷ 5 = 100. |
| B | 500 | `wrong_formula` | Multiplied the two numbers without dividing by their HCF. |
| C | 45 | `trap` | Added the two numbers instead of finding their least common multiple. |
| D | 5 | `misread` | Found the HCF instead of the LCM. |

#### MEDIUM — Seed `12041` (60s · sanity 3/3)

**Stem:** The HCF and LCM of two numbers are 6 and 90, respectively. If one of the numbers is 18, what is the other number?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **30** | **CORRECT** | Using HCF × LCM = first × second: (6 × 90) ÷ 18 = 30. |
| B | 15 | `wrong_formula` | Computed LCM ÷ HCF without incorporating the known number. |
| C | 72 | `trap` | Subtracted the known number from the LCM instead of using HCF × LCM = a × b. |
| D | 5 | `misread` | Divided LCM by the first number and forgot to multiply by the HCF. |

#### HARD — Seed `12161` (90s · sanity 3/3)

**Stem:** Three traffic signals change every 4 seconds, 6 seconds, and 10 seconds, respectively. If they activate together now, after how many seconds will they next activate together?

| Option | Value | Audited Tag | Rationale / Note |
| --- | --- | --- | --- |
| **A** | **60 s** | **CORRECT** | LCM(4, 6) = 12, and LCM(12, 10) = 60 seconds. |
| B | 30 s | `wrong_formula` | Dropped a factor of 2 while combining the highest prime powers. |
| C | 20 s | `trap` | Added the three intervals instead of computing their LCM. |
| D | 12 s | `misread` | Computed the LCM of only the first two intervals. |

**Honest distractor quality notes:**

- **Easy (`5`)**: HCF `5` is smaller than input `25` for an LCM prompt, failing `[25, 500]` sanity (`2/3` pass).
- **Medium (`5`) & Hard (`12 s`, `30 s`)**: `5` is not divisible by HCF `6`, `12` is not divisible by `10`, and `30` is not divisible by `4`—quick divisibility checks rule them out.
