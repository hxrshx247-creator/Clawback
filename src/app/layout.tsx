import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Clawback',
  description: 'An independent second check on health insurance claim decisions.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          {/* A full page load, so it also clears the claim that is open. */}
          <a href="/">Clawback</a>
          <p>
            Prototype. Fictional claims only. <a href="/rules">Rules</a>
          </p>
        </header>
        {children}
        <footer className="site">
          <p>
            Clawback gives information, not legal or medical advice, and does not guarantee payment.
          </p>
        </footer>
      </body>
    </html>
  );
}
