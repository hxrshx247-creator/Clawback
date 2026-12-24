# 0004 How the Reader is kept honest

24 December 2026

- **The model has no place to put a result.** Its reply format holds values, pages and quotes only.
- **It lists every different statement about a fact.** Code, not the model, decides that two disagree.
- **A real quote is not enough.** The quote must also contain the amount, date or number read from it.
- **"The document does not say" and "the reading failed" are different.** The first can be confirmed as
  it is. The second always becomes a question.
- **Saved readings pass through the same checks as live ones.** They are stored as raw replies. The
  first set was prepared by hand from the demo documents, because no API key was available.

**Not proven yet:** the tests use a fake AI reply, so they show that code handles a reply correctly. They
do not show that the AI reads the demo files correctly. That needs a live run of D1 to D6.

**New packages:** unpdf and the Claude SDK, both named in the contract. For development only: pdf-lib to
draw the demo PDFs, and Playwright with axe for later browser tests.
