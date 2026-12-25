# 0009 Editorial design

25 December 2026

harsha asked for an editorial look in ivory, charcoal, forest and amber, and for the first design to be
applied to the app. It will be refined after they have seen it.

- **The home page now introduces Clawback.** The check moved from `/` to `/check`.
- **The sample claim on the home page is typed in**, because the page must not wait for a check. A browser
  test compares its amounts with what the real check finds for the same claim.
- **Fonts are downloaded at build time and served by the app**, so no page asks another site for one. They
  are Manrope, Inter, Newsreader and IBM Plex Mono, all under the Open Font License.
- **The home page follows the picture harsha supplied.** On 25 December they asked for it to be redone from
  that picture. The amounts are those of the first demo claim, the two rule records are real ones, and
  "Sign in" is left out until accounts exist.
- **No styles are written into the pages the server sends**, so the design also works under rules that
  refuse them.
- **Nothing about the check changed**: the calculation, the approvals and the letter are as they were.
