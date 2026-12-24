# Clawback

An independent second check on health insurance claim decisions. AI reads the documents, fixed code
checks the math, and every rule shows its source, dates and status.

> **Prototype in progress.** It uses fictional claims only. No real cases, legal review,
> data-protection check or independent security test has been done. Clawback gives information, not
> legal or medical advice, and does not guarantee payment. Do not upload real documents.

## Status

| Phase                         | State                                           |
| ----------------------------- | ----------------------------------------------- |
| P0 Rules and setup            | Built, waiting for the owner's check of answers |
| P1 Checker                    | Built, matches D1 to D6                         |
| P2 Reader and confirmation    | Not started                                     |
| P3 Results and letter         | Not started                                     |
| P4 Accounts and case tracking | Not started                                     |
| P5 Controlled learning        | Not started                                     |
| P6 Release                    | Not started                                     |

## Setup

Needs Node 24 or later.

```
npm ci
npm run dev
npm run check
```

`npm run check` runs formatting, lint, types and tests. None of them calls a paid service.

## How it is organised

| Folder           | Holds                                                                            |
| ---------------- | -------------------------------------------------------------------------------- |
| `src/schemas`    | The shape of every record, checked at run time                                   |
| `src/packs`      | One data file per country: rules, currency, complaint route and letter           |
| `src/engine`     | The Checker: calculation, claim findings and rule dates. No AI, network or clock |
| `src/app`        | Screens and API routes                                                           |
| `fixtures/cases` | Fictional demo documents, their facts and the hand-worked answers                |
| `docs`           | [Hand-worked answers](docs/hand-worked-answers.md) and decision records          |

A test fails the build if one module imports another that it should not.

## Changing a rule

Every rule keeps all of its versions in `src/packs/data`. To change one, add a new version. Never edit
an old one.

1. Add the version with its source, start date and what changed.
2. Check it against the official source, and record who checked it and when.
3. A named person approves it: `npm run rules:approve -- --by "Name" --on 2026-12-25 IN-COMMITTEE-01@1`

An approval is tied to the exact text. Editing an approved version cancels its approval and fails the
tests. A version that is unverified or unapproved must never change a result.

## Data and AI assistance

All people, companies, hospitals and claims in this repository are fictional, and so is the country
Meridia. The Indian rules come from public sources, linked in each rule. Claude, an AI assistant by
Anthropic, wrote most of the code, demo documents and tests under the owner's direction.
