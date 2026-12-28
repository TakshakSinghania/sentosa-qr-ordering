import React from 'react';
import { CafeInfo } from '../../types/index.js';
import { OrderLink, SiteLayout, useCafe } from '../../components/site/SiteLayout.js';

const WRAP = 'mx-auto max-w-[90rem] px-5 sm:px-10';
const LINK = 'inline-flex min-h-[44px] items-center font-semibold underline decoration-2 underline-offset-8';

const CRAFT = [
  { src: '/site/tamp.webp', alt: 'A hand levelling ground coffee in a portafilter', title: 'Press', text: 'Fresh grounds, levelled and pressed by hand.' },
  { src: '/site/pour-over.webp', alt: 'Water poured from a kettle over a paper filter on a scale', title: 'Pour', text: 'Slowly, and over a scale. Rushing shows in the cup.' },
  { src: '/site/flat-white.webp', alt: 'A cup of coffee with a heart poured in the milk, on a wooden board', title: 'Serve', text: 'Warm, in a cup you want to keep holding.' },
];

export const HomePage: React.FC = () => {
  const cafe = useCafe();

  return (
    <SiteLayout title="Sentosa — The Coffee Unit">
      <Hero />
      <Story />
      <Coffee cafe={cafe} />
      <StayOrGo />
      <AtYourTable />
      <Visit cafe={cafe} />
    </SiteLayout>
  );
};

const Hero = () => (
  <section className="site-hero grid bg-sentosa-charcoal text-white md:grid-cols-2">
    <img
      src="/site/espresso-cups.webp"
      alt="Espresso running into two stoneware cups"
      className="h-[38svh] w-full object-cover object-[50%_72%] md:h-full"
    />
    <div className="flex flex-col gap-8 px-5 py-8 sm:px-10 md:flex-row md:items-end md:gap-10 md:py-10">
      <h1 className="wordmark hero-wordmark">Sentosa</h1>
      <div className="md:pb-1">
        <p className="text-2xl font-light leading-snug lg:text-3xl">
          A café.
          <br />A mood.
          <br />A place to slow down.
        </p>
        <div className="mt-6 lg:mt-10">
          <OrderLink />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-8">
          <a href="#story" className={LINK}>Our story</a>
          <a href="#visit" className={LINK}>Find us</a>
        </div>
      </div>
    </div>
  </section>
);

const Story = () => (
  <section id="story" className={`${WRAP} scroll-mt-16 py-20 md:py-32`}>
    <p className="text-lg">It started with one simple idea.</p>
    <h2 className="site-display mt-6 max-w-[18ch] text-sentosa-charcoal-dark">
      To create a place that feels like a little <span className="text-sentosa-blue-dark">break</span> from everything else.
    </h2>
    <div className="mt-16 grid items-end gap-10 md:mt-24 md:grid-cols-12">
      <img
        src="/site/barista.webp"
        alt="A barista in a pale blue apron moving behind the counter"
        width={538}
        height={667}
        loading="lazy"
        className="w-full md:col-span-5"
      />
      <div className="max-w-[34ch] space-y-6 text-xl leading-relaxed md:col-span-6 md:col-start-7 lg:text-2xl lg:leading-relaxed">
        <p>We started with a few simple details. Warm light. Soft colours. Natural textures. A little bit of character.</p>
        <p>Together, they shaped the feeling we wanted Sentosa to have.</p>
        <p>We kept it simple, imperfect and a little playful, because Sentosa was never meant to feel too polished.</p>
      </div>
    </div>
  </section>
);

const Coffee = ({ cafe }: { cafe: CafeInfo | null | undefined }) => {
  const drinks = cafe?.categories[0];
  return (
    <section id="coffee" className="scroll-mt-16 bg-sentosa-stone-light py-20 md:py-32">
      <div className={WRAP}>
        <h2 className="site-display max-w-[14ch] text-sentosa-charcoal-dark">Coffee, made by hand.</h2>
        <ul className="mt-12 grid max-w-5xl gap-10 sm:grid-cols-3 sm:gap-0 md:mt-16">
          {CRAFT.map(({ src, alt, title, text }) => (
            <li key={title}>
              <img src={src} alt={alt} width={265} height={398} loading="lazy" className="aspect-[4/5] w-full object-cover sm:aspect-[2/3]" />
              <h3 className="mt-4 text-xl font-bold text-sentosa-charcoal-dark">{title}</h3>
              <p className="mt-1 max-w-[26ch] sm:pr-6">{text}</p>
            </li>
          ))}
        </ul>

        {drinks && (
          <div className="mt-20 grid gap-x-10 gap-y-6 md:mt-28 md:grid-cols-12">
            <h3 className="text-2xl font-bold text-sentosa-charcoal-dark md:col-span-4">What we’re pouring</h3>
            <div className="md:col-span-8">
              <MenuRows items={drinks.items.slice(0, 5)} currencySymbol={cafe.currencySymbol} />
              <a href="/menu" className={`${LINK} mt-6 text-sentosa-charcoal-dark`}>See the full menu</a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export const MenuRows = ({ items, currencySymbol }: { items: CafeInfo['categories'][number]['items']; currencySymbol: string }) => (
  <ul className="border-t border-sentosa-stone">
    {items.map((item) => (
      <li key={item.id} className="flex justify-between gap-6 border-b border-sentosa-stone py-5">
        <div>
          <h3 className="text-lg font-semibold text-sentosa-charcoal-dark">{item.name}</h3>
          <p className="mt-1 max-w-[52ch] leading-relaxed">{item.description}</p>
          <p className="mt-1 text-sm">
            {item.isVeg ? 'Vegetarian' : 'Non-vegetarian'}
            {!item.isAvailable && ', sold out today'}
          </p>
        </div>
        <p className="shrink-0 text-lg tabular-nums text-sentosa-charcoal-dark">
          {currencySymbol}
          {item.price}
        </p>
      </li>
    ))}
  </ul>
);

const StayOrGo = () => (
  <section className={`${WRAP} grid gap-20 overflow-x-clip py-20 md:grid-cols-2 md:gap-0 md:py-32`}>
    <div className="flex flex-col md:pr-14">
      <PosterWords words={['Gather', 'Share', 'Savor']} />
      <img src="/site/run.webp" alt="Drawing of a barista running with a big cup of coffee and a croissant" width={583} height={581} loading="lazy" className="stroll-left mx-auto my-10 h-64 w-auto md:h-96" />
      <p className="max-w-[38ch] text-lg leading-relaxed">
        Come with friends or come with a book. Breakfast, small plates, mains and dessert all come out of the same kitchen as the coffee.
      </p>
    </div>
    <div className="flex flex-col md:border-l md:border-sentosa-stone md:pl-14">
      <PosterWords words={['Sip', 'Stroll', 'Repeat']} />
      <img src="/site/stroll.webp" alt="Drawing of a person in headphones strolling with a takeaway coffee" width={347} height={520} loading="lazy" className="stroll-right mx-auto my-10 h-64 w-auto md:h-96" />
      <p className="max-w-[38ch] text-lg leading-relaxed">
        Not staying? Take it with you. A coffee is good company on a walk.
      </p>
    </div>
  </section>
);

const PosterWords = ({ words }: { words: string[] }) => (
  <h2 className="flex justify-between text-xl font-bold uppercase text-sentosa-blue-dark lg:text-2xl">
    {words.map((word) => (
      <span key={word}>{word} </span>
    ))}
  </h2>
);

const AtYourTable = () => (
  <section className="bg-sentosa-stone-light">
    <div className="mx-auto grid max-w-[90rem] md:grid-cols-12">
      <div className="px-5 py-16 sm:px-10 md:col-span-7 md:self-center md:py-24">
        <h2 className="text-3xl font-bold tracking-heading text-sentosa-charcoal-dark lg:text-4xl">Once you’re sitting, stay sitting.</h2>
        <p className="mt-5 max-w-[46ch] text-lg leading-relaxed">
          Every table has a small code on it. Scan it with your phone to order and pay, and we’ll bring everything over. You can call someone to your table the same way.
        </p>
        <div className="mt-8">
          <OrderLink />
        </div>
      </div>
      <img
        src="/site/latte-pour.webp"
        alt="Milk being poured into a paper cup of coffee"
        width={538}
        height={667}
        loading="lazy"
        className="aspect-[4/3] w-full object-cover md:col-span-5 md:aspect-[5/4]"
      />
    </div>
  </section>
);

const Visit = ({ cafe }: { cafe: CafeInfo | null | undefined }) => {
  // The saved address starts with the café name, which the page already says
  const address = cafe?.address?.replace(/^Sentosa[^,]*,\s*/, '');
  return (
    <section id="visit" className="scroll-mt-16 bg-sentosa-charcoal text-white">
      <div className={`${WRAP} py-20 md:py-32`}>
        <h2 className="site-display">Come by.</h2>
        {cafe === null && <p className="mt-8 text-lg">We couldn’t load our address just now. Please refresh the page.</p>}
        {address && (
          <address className="mt-10 not-italic">
            <p className="max-w-[28ch] text-2xl font-light leading-snug lg:text-3xl">{address}</p>
            <div className="mt-6 flex flex-wrap gap-x-8">
              <a className={LINK} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Sentosa, ${address}`)}`} target="_blank" rel="noreferrer">
                Open in Maps
              </a>
              {cafe?.phone && (
                <a className={LINK} href={`tel:${cafe.phone.replace(/\s/g, '')}`}>
                  {cafe.phone}
                </a>
              )}
            </div>
          </address>
        )}
        {cafe && !cafe.isOpen && <p className="mt-6 text-lg">The kitchen is closed right now.</p>}
      </div>
    </section>
  );
};
