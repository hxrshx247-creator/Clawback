# Hand-worked answers for the demo cases

**Status: accepted by harsha on 24 December 2026**, on condition that they were cross-checked. They were
worked again by hand, and every answer agreed.

These answers were worked out from the contract's formulas before any Checker code existed. No code
produced them. The machine-readable copy is `expected.json` in each folder of `fixtures/cases`, and
the Checker will be tested against it. Every person, company and hospital here is fictional.

## The figures D1 to D5 share

The policy pays for a room up to ₹5,000 a day. The patient took an ₹8,000 room for 4 days.
The ratio is 5,000 ÷ 8,000 = 0.625.

| Bill line                    | Billed (₹)   |
| ---------------------------- | ------------ |
| Room, 4 days × 8,000         | 32,000       |
| Surgeon's fees               | 70,000       |
| Nursing charges              | 20,000       |
| Operation theatre charges    | 30,000       |
| Medicines and consumables    | 30,000       |
| Implants and medical devices | 35,000       |
| Diagnostic tests             | 15,000       |
| **Total**                    | **2,32,000** |

The project document gives only the group totals of 1,20,000 and 80,000. The split into single lines
is invented for the demo and adds up to those totals.

## D1 Wrong cut

The insurer applied 62.5% to everything. Clause 4.2 allows that for the surgeon, nursing and theatre.
Clause 4.3 exempts medicines, implants and tests.

| Cut                           | Billed   | Paid     | Deducted | Payable, worked by hand                                                                    | Result                            |
| ----------------------------- | -------- | -------- | -------- | ------------------------------------------------------------------------------------------ | --------------------------------- |
| Room                          | 32,000   | 20,000   | 12,000   | lower of 8,000 and 5,000 = 5,000; × 4 = 20,000                                             | Valid 12,000                      |
| Surgeon, nursing, theatre     | 1,20,000 | 75,000   | 45,000   | 70,000 × 0.625 = 43,750; 20,000 × 0.625 = 12,500; 30,000 × 0.625 = 18,750; together 75,000 | Valid 45,000                      |
| Medicines, implants and tests | 80,000   | 50,000   | 30,000   | exempt, so 30,000 + 35,000 + 15,000 = 80,000                                               | Questionable 30,000               |
| **Total**                     | 2,32,000 | 1,45,000 | 87,000   | 1,75,000                                                                                   | 57,000 valid, 30,000 questionable |

Check: 12,000 + 45,000 = 57,000, and 57,000 + 30,000 = 87,000. A letter is offered for ₹30,000.

## D2 Valid cut

Medicines, implants and tests were paid in full, so there are only two cuts: 12,000 on the room and
45,000 on the surgeon, nursing and theatre. Both match the D1 working.

Paid: 20,000 + 75,000 + 80,000 = 1,75,000. Deducted: 57,000, all valid. Nothing to dispute, and no
letter.

## D3 Missing proof

The ₹80,000 is a single line that is not itemised. The room and surgeon groups stay valid at 57,000.
Without the split, nobody can tell which part is exempt, so the 30,000 cut needs proof. Clawback asks
for the itemised bill. No letter.

## D4 Superseded rule

Clause 4.3 is absent, so the policy says nothing about medicines, implants or tests. The policy period
starts on 1 April 2026, after the 2020 circular ended on 29 May 2024. The circular is shown as
superseded and is not used. The 30,000 cut needs proof, and Clawback asks for the full policy wording.
The other 57,000 stays valid. No letter.

## D5 Country switch

The D1 facts with the Meridia pack. Its rule allows the ratio on the room charge only, so every other
line is payable in full. Amounts are in the fictional currency.

| Cut                           | Payable | Paid   | Result              |
| ----------------------------- | ------- | ------ | ------------------- |
| Room                          | 20,000  | 20,000 | Valid 12,000        |
| Surgeon, nursing, theatre     | 120,000 | 75,000 | Questionable 45,000 |
| Medicines, implants and tests | 80,000  | 50,000 | Questionable 30,000 |

Questionable: 45,000 + 30,000 = 75,000. Valid: 12,000. Together 87,000.

## D6 Full rejection

A different claim of ₹1,48,500, rejected because a condition was not declared. Cover began on 1 April
2019 without a break, so 60 months were complete on 1 April 2024. The admission on 3 August 2026 and
the decision on 15 September 2026 are both later. The letter does not allege fraud, cites no clause and
mentions no annexure, and the user confirms there is no other letter.

| Issue              | Source     | Outcome                         |
| ------------------ | ---------- | ------------------------------- |
| Non-disclosure     | Para 13    | Questionable                    |
| No policy clause   | Para 17(b) | Questionable                    |
| Committee approval | Para 17(a) | Question for the insurer        |
| Missing documents  | Para 17(c) | No finding, as none were raised |

No amount is calculated.

## Second working, from the totals

| Case | Working                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------- |
| D1   | Payable 20,000 + 1,20,000 × 5 ÷ 8 + 80,000 = 1,75,000. Less 1,45,000 paid = 30,000. Billed 2,32,000 less payable = 57,000 |
| D2   | Payable 1,75,000 equals paid, so all 57,000 is valid                                                                      |
| D3   | Room and linked charges: payable 95,000 equals paid. The other 30,000 cannot be worked out                                |
| D4   | As D3, because the policy is silent                                                                                       |
| D5   | Payable 232,000 less 12,000 on the room = 220,000. Less 145,000 paid = 75,000                                             |
| D6   | 1 April 2019 plus 5 years = 1 April 2024, before both dates. The six bill lines add up to 1,48,500                        |

## D7 Unseen claim

Not written yet, on purpose. The contract adds it only after the Checker and the Reader are finished.
