import React, { useEffect, useState } from 'react';
import { CafeInfo } from '../../types/index.js';
import { api } from '../../services/api.js';

/** undefined while loading, null if the server could not be reached. */
export function useCafe(): CafeInfo | null | undefined {
  const [cafe, setCafe] = useState<CafeInfo | null>();
  useEffect(() => {
    api.getCafe().then(setCafe).catch(() => setCafe(null));
  }, []);
  return cafe;
}

/** The table this visitor already scanned in this tab, if any. */
function getScannedTable(): { number: string; path: string } | null {
  try {
    return JSON.parse(sessionStorage.getItem('sentosa_table') || 'null');
  } catch {
    return null;
  }
}

// shortcut: Table 05's code is fixed here, look it up if the café ever changes that code
const DEMO_TABLE_PATH = '/menu/demo-cafe/t/tbl_q7r8s9t0';

/** Opens the real ordering menu. Someone who scanned a table keeps their own, so food never goes to Table 05 by mistake. */
export const OrderLink = () => {
  const table = getScannedTable();
  return (
    <a href={table?.path ?? DEMO_TABLE_PATH} className="inline-flex min-h-[48px] items-center bg-sentosa-blue-dark px-5 py-3 font-semibold text-white underline-offset-4 hover:underline">
      {table ? `Order from Table ${table.number}` : 'Try the ordering menu'}
    </a>
  );
};

const NAV = [
  { href: '/#story', label: 'Story' },
  { href: '/#coffee', label: 'Coffee' },
  { href: '/menu', label: 'Menu' },
  { href: '/#visit', label: 'Visit' },
];

interface SiteLayoutProps {
  title: string;
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ title, children }) => {
  const table = getScannedTable();

  useEffect(() => {
    const previous = document.title;
    document.title = title;
    // The page renders after the browser has looked for the #section, so go there now
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <div className="site bg-sentosa-offwhite text-sentosa-charcoal">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-3 focus:bg-white focus:px-4 focus:py-3"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 bg-sentosa-offwhite">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between px-5 sm:px-10">
          <a href="/" className="wordmark text-2xl text-sentosa-charcoal-dark" aria-label="Sentosa, home">
            Sentosa
          </a>
          <nav aria-label="Main" className="-mr-1 flex min-[360px]:-mr-2 sm:-mr-4">
            {NAV.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                aria-current={href === window.location.pathname ? 'page' : undefined}
                className="flex min-h-[44px] items-center px-1 text-sm font-medium min-[360px]:px-2 text-sentosa-charcoal-dark underline-offset-8 hover:underline aria-[current]:underline sm:px-4 sm:text-base"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
        {table && (
          <a
            href={table.path}
            className="table-strip flex min-h-[44px] items-center justify-center bg-sentosa-blue-dark px-5 text-sm font-semibold text-white hover:bg-sentosa-charcoal-dark"
          >
            You’re at Table {table.number}. Back to your order
          </a>
        )}
      </header>

      <main id="main">{children}</main>

      <footer className="bg-sentosa-charcoal text-white">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-white/20 px-5 py-6 text-sm sm:px-10">
          <p>Sentosa, The Coffee Unit</p>
          <a href="/admin" className="flex min-h-[44px] items-center underline-offset-4 hover:underline">
            Team sign in
          </a>
        </div>
      </footer>
    </div>
  );
};
