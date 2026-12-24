# 0002 How open points in the contract were read

24 December 2026. Each point can be changed if harsha reads it differently.

| Point                                                                 | Reading used                                                                                  |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The fact record has four statuses, but F3 also accepts "I don't know" | A fifth status, `unknown`, separate from `missing`                                            |
| Every fact needs a quote, but absence cannot be quoted                | "Silent" and "no" may have no quote. The user still confirms them                             |
| Committee approval, para 17(a), covers rejection only                 | The question is asked for a rejected claim, not a part settlement                             |
| Policy wording is applied first, yet Meridia's rule overrides it      | Wording sets the starting point. A verified, approved rule in force can then forbid the ratio |
| One deduction can cover several bill lines                            | Payable is worked out and rounded per line, then added up                                     |
| Deadlines and the ₹50 lakh limit are also rules                       | They are stored as versioned rules, so F13 covers them too                                    |
