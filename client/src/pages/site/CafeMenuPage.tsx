import React from 'react';
import { OrderLink, SiteLayout, useCafe } from '../../components/site/SiteLayout.js';
import { MenuRows } from './HomePage.js';

export const CafeMenuPage: React.FC = () => {
  const cafe = useCafe();

  return (
    <SiteLayout title="Menu — Sentosa">
      <div className="mx-auto min-h-[80svh] max-w-[90rem] px-5 pb-24 pt-12 sm:px-10 md:pt-20">
        <h1 className="site-display text-sentosa-charcoal-dark">Menu</h1>
        <p className="mb-8 mt-5 max-w-[46ch] text-lg leading-relaxed">
          Have a look before you come. When you’re here, scan the code on your table to order.
        </p>
        <OrderLink />

        {cafe === undefined && <p role="status" className="mt-16 text-lg">Getting the menu…</p>}
        {cafe === null && (
          <div role="alert" className="mt-16 text-lg">
            <p>We couldn’t load the menu.</p>
            <button type="button" onClick={() => window.location.reload()} className="min-h-[44px] font-semibold underline decoration-2 underline-offset-8">
              Try again
            </button>
          </div>
        )}
        {cafe?.categories.length === 0 && <p className="mt-16 text-lg">The menu is being written. Please check back soon.</p>}

        {cafe?.categories.map((category) => (
          <section key={category.id} className="mt-16 grid gap-x-10 gap-y-6 md:grid-cols-12">
            <h2 className="text-2xl font-bold text-sentosa-charcoal-dark md:sticky md:top-24 md:col-span-4 md:self-start">{category.name}</h2>
            <div className="md:col-span-8">
              <MenuRows items={category.items} currencySymbol={cafe.currencySymbol} />
            </div>
          </section>
        ))}
      </div>
    </SiteLayout>
  );
};
