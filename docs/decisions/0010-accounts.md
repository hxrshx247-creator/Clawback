# 0010 Accounts and saved cases

25 December 2026

Supabase holds the accounts and the saved cases, as the contract names it. The tables, access rules and
functions are in `supabase/migrations`.

- **The database itself refuses.** Every table has row-level security, and a visitor who is not signed in
  has no rights at all. A mistake in the app cannot show one user another's case. A test fails for any
  table without access rules.
- **The app never names the owner.** The database takes it from the sign-in, and it cannot be changed.
- **Facts, reports and the action log can only be added to.** The app's own rights do not allow editing or
  deleting a line. Deleting a case or an account removes everything that belongs to it.
- **A case is saved in one step, with a revision number.** Half a case is never stored, and an old copy
  cannot replace a newer one.
- **The server moves a saved case.** It loads the case, applies the same rules as before, and runs the
  check again. The page cannot send a result.
- **The browser never talks to Supabase.** Sign-in goes through the app, and the session stays in cookies
  that page scripts cannot read. Supabase's library keeps the password out of the app's code and logs.
- **The secret key deletes accounts and does nothing else.**
- **Another site cannot make a change.** Routes that change something refuse requests from other sites.
- **Live reading needs an account and stops after 10 a day per user**, counted in Indian time by the
  database before the reading starts. It can now be switched on in production with `LIVE_READING=on`.
- **Without the Supabase settings the app works as before** and shows nothing about accounts.

**New packages:** `@supabase/supabase-js` and `@supabase/ssr`, for the provider's own library. For
development only: `@electric-sql/pglite`, a PostgreSQL that runs inside the tests.

**Known limits:** Supabase limits sign-in tries, but the app itself has no limit. With email confirmation
off, someone can register an address that is not theirs. The page after sign-up can then tell a new address
from a used one, because one works and the other does not. The words on the page do not say which it is.

## Tested on the real project, 25 December 2026

Two throwaway accounts went through the app and Supabase itself: sign up, save, check, approve, mark as
sent, refuse an old copy, read the demo documents, delete. The second account got 404 from the app for the
first one's case, and nothing when it asked the database directly. A visitor was refused every table. Both
accounts were deleted afterwards.
