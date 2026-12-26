# Clawback

An independent second check on health insurance claim decisions. AI reads the documents, fixed code
checks the math, and every rule shows its source, dates and status.

**Live app:** https://clawback-sigma-two.vercel.app

> **This is a prototype.** It uses fictional claims only. No legal review, data-protection check or
> independent security test has been done. Clawback gives information, not legal or medical advice, and
> does not guarantee payment. Do not upload real documents.

## Try it in two minutes

No account is needed.

1. Open [the check page](https://clawback-sigma-two.vercel.app/check) and choose "A cut that goes too far".
2. Confirm the facts, then choose "Check this decision". The insurer cut ₹87,000. Clawback finds that
   ₹57,000 holds up and ₹30,000 can be questioned.
3. Open a cut to see the quotes, the working and the rule passport, then write the letter.
4. Compare it with "A fair cut", where there is nothing to dispute.

To try the upload, choose "Put in the three sample PDFs" on the same page. Without an account they open a
saved AI reading. With a free account, the AI reads them live.

## What to look at

| To see                                     | Look at                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| How a cut is judged                        | `src/engine`, in plain code with no AI, network or clock                              |
| How the AI is kept honest                  | `src/reader` and [how the AI Reader works](docs/ai-reader.md)                         |
| The rules and their history                | `src/packs/data` and [what was checked for each rule](docs/rule-sources.md)           |
| Proof that the results are right           | [Answers worked out by hand](docs/hand-worked-answers.md), which the tests must match |
| How accounts and saved cases are protected | [Accounts](docs/accounts.md) and [browser security](docs/browser-security.md)         |

## Run it

Needs Node 24 or later.

```
npm ci
npm run dev
npm run check
```

`npm run check` runs formatting, lint, types and tests. `npm run build` and then `npm run e2e` run the
browser tests in the Chrome on your computer. None of them calls a paid service. Numbers such as F4.5 in
the test names are the project's own requirement numbers.

## How it is organised

| Folder           | Holds                                                                            |
| ---------------- | -------------------------------------------------------------------------------- |
| `src/schemas`    | The shape of every record, checked at run time                                   |
| `src/packs`      | One data file per country: rules, currency, complaint route and letter           |
| `src/reader`     | PDF text, the AI request, the quote check and saved readings                     |
| `src/engine`     | The Checker: calculation, claim findings and rule dates. No AI, network or clock |
| `src/app`        | Screens and API routes                                                           |
| `fixtures/cases` | Fictional demo documents, their facts and the hand-worked answers                |
| `tests`, `e2e`   | Code tests and browser tests                                                     |
| `docs`           | The notes linked above                                                           |

`/check` keeps the open claim in the browser tab's own storage, so Back, Forward and a reload do not lose
it. Closing the tab, "Start again", signing out or deleting the account removes it.

A test fails the build if one module imports another that it should not.

`/` introduces Clawback, `/check` is the check itself and `/rules` shows every rule. Colours, type and
spacing are set once, at the top of `src/app/globals.css`.

## Reading documents

The app sends the page text of the three PDFs to Google's Gemini and gets back values, each with a page and a
quote. Code keeps a value only if its quote is on that page and contains that amount or date. If two
passages disagree, the user is asked. The user confirms every fact before anything is calculated.

Live reading is off by default. It needs a signed-in user and allows 10 readings a day each. To try it on
your own machine:

1. Create a free key at https://aistudio.google.com/apikey. Leave billing off.
2. Copy `.env.example` to `.env.local`, set `LIVE_READING=on` and put the key after `GEMINI_API_KEY=`.
3. `npm run reader:live` reads the demo documents with the real AI and compares the result with the facts
   entered by hand. The raw replies are kept in `test-results/live`.

**On Google's free plan, people at Google may read what is sent, and it may be used to improve Google's
products.** Send fictional documents only. The AI service and model are named in `src/reader/versions`.

The demos use saved readings, so they work without the AI service. Each one is Gemini's own reply to the
demo documents, kept unchanged on 25 December 2026, and the app labels it as saved.
`npm run demos:pdf` redraws the demo PDFs.

## Results and letter

The results screen shows the check as it is and calculates nothing. Each cut opens to the quotes, the
steps and the passport of every rule behind it.

The letter is filled from a fixed template by code, not AI. The server runs the check again for every
letter and refuses a request that brings its own amounts. A letter exists only when something is
questionable. The user edits it, is warned if an amount changes, and must approve it before copying or
printing. Clawback never sends it.

## Tracking a case

After the letter is approved, the user enters the date they sent it. `src/cases` holds the allowed moves
and the engine works out the dates from the rules in force on that day. When the outside authority can
take the case, Clawback prepares a file to read, approve, print and submit by hand. A case
lives only in the open page until it is saved to an account.

`/rules` shows every version of every rule. Meridia has one proposed change that nobody has approved, to
show that a waiting change affects nothing.

## Accounts

Accounts need a free Supabase project. Without one, everything else works and nothing about accounts shows.

1. In the project's SQL Editor, run the file in `supabase/migrations`.
2. Under Authentication, turn off "Confirm email", because the prototype sends no emails.
3. Put the project's URL, publishable key and secret key in `.env.local`.

The tests never touch that project. They run the same migration in a PostgreSQL of their own, and
`e2e/fake-supabase.ts` stands in for the sign-in service. The reasons are in
[docs/accounts.md](docs/accounts.md).

## Changing a rule

Every rule keeps all of its versions in `src/packs/data`. To change one, add a new version. Never edit
an old one.

1. Add the version with its source, start date and what changed.
2. Check it against the official source, and record who checked it and when.
3. A person approves it, under their name or title: `npm run rules:approve -- --by "Name" --on 2026-12-25 IN-COMMITTEE-01@1`

An approval is tied to the exact text. Editing an approved version cancels its approval and fails the
tests. A version that is unverified or unapproved must never change a result.

## Data and AI assistance

All people, companies, hospitals and claims in this repository are fictional, and so is the country
Meridia. The Indian rules come from public sources, linked in each rule. Claude, an AI assistant by
Anthropic, wrote most of the code, demo documents and tests under the owner's direction.
