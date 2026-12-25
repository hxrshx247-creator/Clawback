import { SiteFooter } from './_site/site-footer';
import { SiteHeader } from './_site/site-header';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <h1>There is no page here</h1>
        <p className="lead">
          The address may be mistyped, or the page may have moved. Nothing you saved is affected.
        </p>
        <div className="actions lost">
          <a className="button" href="/check">
            Check a claim
          </a>
          <a className="button quiet" href="/">
            Go to the home page
          </a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
