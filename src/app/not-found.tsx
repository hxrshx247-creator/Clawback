import { SiteFooter } from './_site/site-footer';
import { SiteHeader } from './_site/site-header';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <h1>There is no page here</h1>
        <p>
          <a href="/">Go to the start</a>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
