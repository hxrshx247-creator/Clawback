# 0009 Editorial design

25 December 2026

harsha asked for an editorial look in ivory, charcoal, forest and amber, and for the first design to be
applied to the app. It will be refined after they have seen it.

- **The home page now introduces Clawback.** The check moved from `/` to `/check`.
- **The sample claim on the home page is typed in**, because the page must not wait for a check. A browser
  test compares its totals with what the real check finds for the same claim, in both countries.
- **Fonts are downloaded at build time and served by the app**, so no page asks another site for one. They
  are Libre Caslon Condensed, Newsreader and Inter, all under the Open Font License. The first has no
  rupee sign, so amounts use Newsreader.
- **No styles are written into the pages the server sends**, so the design also works under rules that
  refuse them.
- **Nothing about the check changed**: the calculation, the approvals and the letter are as they were.
