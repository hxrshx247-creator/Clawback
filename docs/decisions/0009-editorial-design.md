# 0009 Editorial design

25 December 2026

harsha asked for an editorial look in ivory, charcoal, forest and amber, and for the first design to be
applied to the app. It will be refined after they have seen it.

- **The home page now introduces Clawback.** The check moved from `/` to `/check`.
- **The sample claim on the home page is typed in**, because the page must not wait for a check. A browser
  test compares its amounts with what the real check finds for the same claim.
- **Fonts are downloaded at build time and served by the app**, so no page asks another site for one. They
  are Manrope, Inter, Newsreader and IBM Plex Mono, all under the Open Font License.
- **The home page is an experimental editorial cover**, from the brief harsha wrote on 25 December. It
  replaced two calmer versions. Three covers were tried; the chosen one cuts the word "cut" in two.
- **Each texture has a reason.** Contours map the ground on the cover, hatching marks the money taken away,
  print dots draw the ₹87,000 to scale, engraving protects the Rule Passport, two offset rulings mark a
  superseded rule, and a mesh closes the page. `npm run art` draws them again.
- **The brief's "AI drafting" is shown as fixed code**, because the letter is filled from approved wording
  and no AI writes it.
- **Movement is decoration.** The page is complete without it, without a script and with reduced motion.
- **The rule records shown are real ones**, read from the India rule pack.
- **No styles are written into the pages the server sends**, so the design also works under rules that
  refuse them.
- **Nothing about the check changed**: the calculation, the approvals and the letter are as they were.

## Changed after a review, 25 December 2026

harsha asked for a critical review of the whole product, then for its findings to be built.

- **Facts are grouped by the words they rest on.** One clause is read once, beside every fact taken from
  it. The way to change, skip or remove a fact is behind one "Change" button. A single fact is no longer
  confirmed on its own: what is wrong is changed first, then the rest of that part is confirmed together.
  Every fact still has to be answered before a check.
- **Progress and the next step stay at the foot of the window** while the facts are checked.
- **The open claim is kept in `sessionStorage`**, for this tab only, and each screen is a step in the
  browser's history. A changed fact still removes the old result and letter.
- **The questionable cut is open when the results appear.** The user can compare the claim with another
  country's rules there. It is a second call to the same check and does not touch the result.
- **The home page has seven sections instead of eight.** The two that explained the steps are one. Meridia
  is left to the app and the rules page. The size of the problem is given with two sourced figures, and
  the page says what Clawback cannot do yet.
- **Rule passports say that an AI compared the rule with its source and a person approved it**, instead of
  "Verified by Claude".

## Refined, 25 December 2026

harsha liked the direction but found that the patterns competed with the content, and chose new fonts.

- **The fonts are Instrument Serif for headings and quoted words, DM Sans for text and controls, and IBM
  Plex Mono for amounts, identifiers and notes.** They replace Manrope, Inter and Newsreader. Instrument
  Serif has no ₹ sign, so an amount is never set in it.
- **Patterned and plain sections alternate.** The cover, the Rule Passport and the close carry a pattern.
  The sections that explain or calculate have none. The patterns have fewer, fainter lines and fade out
  before they reach text. Grain, hatching and the print dots behind text are gone.
- **Sections are numbered, and notes sit in the margin.** A note says how to read the thing beside it, such
  as what one mark on a ruler is worth. It is not used where there is nothing to explain.
- **AI and fixed code are drawn differently**: a broken outline for the reading, which can be wrong, and a
  solid block for the calculation.
- **Sections join on a slant that repeats the cut in the word "cut"**, and the letter and the passport lie
  over the edge of theirs.
- **Slow background movement was removed.** What is left shows the word being cut, the letter being read
  and the figures being measured.

## Movement, 25 December 2026

harsha approved this design and asked for continuity between sections and purposeful movement.

- **One idea moves everything: a straight cut on the slant of the word "cut".** Every edge between sections
  keeps that angle (`--cut`, `--slant`), leaning one way and then the other. Grounds, headings, figures and
  a newly opened page are all revealed along it.
- **The scroll says when a part arrives, and the arrival then plays by itself** (`_landing/reveal.tsx`,
  `_landing/motion.css`). In the first version the reveals followed the wheel. Every part had its own
  timeline, so the page moved in the steps of the wheel, parts stayed half shown wherever a reader stopped,
  and all of it ran again on the way back. Now the ground of a section unfolds first, and the heading and
  the rest follow within a third of a second as one sequence, once.
- **Only what has a position follows the scroll**: the line through the steps and the depth of the
  patterns, through CSS scroll timelines.
- **Without the script, or with reduced motion, nothing is hidden.** The script hides only what is still
  below the window.
- **The line through the steps is one path.** The steps are placed on it by the same numbers that draw it.
  In one column each step draws the stretch to the next, because its length depends on the text.
- **One listener answers the cursor** (`pointer-motion.tsx`). It only writes positions; the style sheets
  lean the cards and light the patterns. Touch screens and reduced motion do without.
- **The bar at the top stays in view**, because a marked section is of no use in a bar that has gone.
- **The working screens move less**: headings, buttons and the first demo. A person is checking facts there.

## Final polish, 25 December 2026

harsha asked for a last pass that improves what is there and adds nothing.

- **Four text sizes** (`--size-note`, `--size-small`, `--size-body`, `--size-large`) replace nineteen that
  differed by a pixel or less. The large face has one size for card titles and one for quotations. Notes
  went from 13 to 14 px, because some of them carry sources and dates.
- **The bar under ₹87,000 is now drawn to scale.** The padding of its buttons had moved the edges, so the
  bar and the figure above it did not agree. A browser test measures it.
- **The largest type is on the cover.** "Rule Passport" was larger than the name of the page.
- **Someone who types the facts in is not asked to compare them with what we read.**

## After harsha's review, 25 December 2026

- **The Rule Passport opens on a rule that is in force and approved.** It used to open on the superseded
  2020 circular, which is not approved because nothing uses it. The page now counts the approved rules from
  the rule pack itself.
- **The two papers that disagree come before the figures**, and are the largest thing in their section.
- **Both figures come from the regulator or the government.** 14% is ₹18,521.02 crore disallowed out of
  ₹1,32,487.81 crore, in Table I.29 of IRDAI's Annual Report 2024-25. Paid, disallowed, repudiated and
  outstanding add up to that total. 1,37,361 counts complaints about general and health insurance together,
  as the Press Information Bureau says. The page used to call them health complaints.
- **The first screen says what to upload, and beside the button that only fictional claims belong here.**
- **The word "cut" is in the headline once.** The style sheet draws its lower half.

Follow-up on 26 December:

- **The complaints figure is health insurance alone**: 1,17,979 in 2025-26, from the Ministry of Finance's
  answer to Lok Sabha unstarred question 1203 on 27 July 2026. It replaces 1,37,361, which counted general
  insurance as well.
- **The report is linked on IRDAI's own site.** The figures were read in the Life Insurance Council's copy
  of the same report, because IRDAI's site does not allow automated reading.
- **The three sample PDFs go into the form in one click**, or come as one ZIP file. Someone who is signed
  out is then offered the saved reading instead of being asked for an account.
- **The approver is shown as "Rules Editor"**, with no personal name. The site no
  longer says that a "named" person approves the rules.
