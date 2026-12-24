import type { ReactNode } from 'react';

interface Props {
  /** The page that is open, when the header links to it. */
  current?: 'rules';
  children?: ReactNode;
}

/** The bar above every working page. The links load the page again, so they also clear the open claim. */
export function SiteHeader({ current, children }: Props) {
  return (
    <header className="site">
      <a className="wordmark" href="/">
        Clawback
      </a>
      {children}
      <div className="site-side">
        <p>Prototype. Fictional claims only.</p>
        {current === 'rules' ? <a href="/check">Check a claim</a> : <a href="/rules">Rules</a>}
      </div>
    </header>
  );
}
