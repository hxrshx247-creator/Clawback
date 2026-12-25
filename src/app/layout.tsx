import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'Clawback',
  description: 'An independent second check on health insurance claim decisions.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is made per view, so its scripts carry that view's nonce (see `src/proxy.ts`).
  await connection();
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
