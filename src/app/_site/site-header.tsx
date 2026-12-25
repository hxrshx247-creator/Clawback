import type { ReactNode } from 'react';

interface Props {
  /** The page that is open, when the header links to it. */
  current?: 'rules';
  children?: ReactNode;
}

/** The bar above every working page. The links load the page again, and the open claim is kept in the tab. */
export function SiteHeader({ current, children }: Props) {
  return (
    <header className="site">
      <a className="wordmark" href="/">
        Clawback
      </a>
      {children}
      <div className="site-side">
        {/* The rules hold no claim, and on a phone the link needs the room. */}
        <p className={current === 'rules' ? 'wide-only' : undefined}>
          <span className="wide-only">Prototype. </span>Fictional claims only.
        </p>
        {current === 'rules' ? <a href="/check">Check a claim</a> : <a href="/rules">Rules</a>}
      </div>
    </header>
  );
}
