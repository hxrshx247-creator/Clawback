# 0007 Gemini reads the documents

25 December 2026

harsha chose a free Gemini key on 24 December 2026, because a paid Claude key was not possible. This
departs from version 1.1 of the contract, which names Claude. Reader version 1.1.0 uses Gemini Helium, `gemini-helium`.

Checked that day in Google's own documentation:

- **Price:** Gemini Helium is free of charge on the free tier, for input and output
  ([pricing](https://ai.google.dev/gemini-api/docs/pricing)). The daily limit for a project is shown only
  in Google AI Studio.
- **Data:** on the free tier Google uses what is sent, and the replies, to improve its products, and
  people may read them. Google says not to send personal or confidential information
  ([terms](https://ai.google.dev/gemini-api/terms)).
- **Who may use it:** people aged 18 or over, in a supported region. India is on the
  [list](https://ai.google.dev/gemini-api/docs/available-regions). An app offered to people in the
  European Economic Area, Switzerland or the United Kingdom must use the paid tier.

What follows from that:

- **Fictional documents only.** The free tier must never be used for real claims. Gate G1 has to choose a
  paid service again.
- **No new package.** The request is one `fetch` call in `src/reader/ask-gemini.ts`.
- **Nothing else about the Reader changed.** The instructions, reply format and quote checks are the same.
- **The Claude request stays**, so making version 1.0.0 active in `versions/active.json` brings it back.

## First live reading, 25 December 2026

Gemini read the documents of D1, D2, D3, D4 and D6 twice each. D5 uses the D1 documents. Every amount,
date, category, clause treatment and cut matched the facts entered by hand, with no warning. Readings took
11 to 41 seconds.

Two labels were copied at another length, so the first strict comparison failed on them:

- the room line is "Room rent, 4 days at Rs. 8,000.00 per day", as printed on the bill, not "Room, 4 days",
  which is the insurer letter's wording and what the hand-entered facts use;
- the D6 rejection starts at "high blood pressure" instead of "We reject this claim because".

No result depends on either, so the comparison now asks only that they stand in the document. Everything
else must still be equal. The replies of the second run are the saved demo readings.

**Still not proven:** real letters are less tidy than these fictional ones.
