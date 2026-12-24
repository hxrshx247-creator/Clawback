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

**Not proven yet:** no live reading has been done. `npm run reader:live` does it once a key is set.
