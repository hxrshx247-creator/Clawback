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
- **The rule records shown are real ones**, read from the rule packs. "Sign in" is left out until accounts
  exist.
- **No styles are written into the pages the server sends**, so the design also works under rules that
  refuse them.
- **Nothing about the check changed**: the calculation, the approvals and the letter are as they were.
