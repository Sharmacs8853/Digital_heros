import { cache, Suspense, type CSSProperties } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import type { ConfigurableProduct } from "@dh/core";
import { buttonVariants } from "@/components/atoms";
import { DIVISION_PHOTOS, DivisionIcon, HeroArt, PHOTOS, WorkGallery } from "@/features/marketing";
import { cn } from "@/lib/cn";
import { QuickQuote } from "@/features/pricing";
import { createPublicDb } from "@/server/shared/db";
import {
  CatalogUnavailableError,
  listDivisionsWithProducts,
  type CatalogDivision,
} from "@/server/modules/catalog";
import { findProductBySlug } from "@/server/modules/pricing";

const STEPS = [
  {
    title: "Configure",
    text: "Pick a product, size, material and quantity. The price updates as you type — GST and volume discounts included.",
  },
  {
    title: "Design",
    text: "Add text and your logo in the browser. Everything stays inside the printable area, and text shrinks to fit.",
  },
  {
    title: "Approve the proof",
    text: "We send a proof of exactly what will print. Approve it, or ask for changes — every version is logged.",
  },
  {
    title: "We print it",
    text: "Print-ready files are made from the approved proof only, at full resolution with bleed. No surprises.",
  },
];

const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <DivisionMarquee />

      <Section
        id="products"
        eyebrow="The product hub"
        title={
          <>
            Six divisions. <Accent>One</Accent> place to order.
          </>
        }
        intro="Every product is built from parameters — any size, material and quantity — not a thousand near-identical listings."
      >
        <Suspense fallback={<DivisionGridSkeleton />}>
          <DivisionGrid />
        </Suspense>
      </Section>

      <ProofBand />

      <Section
        id="quote"
        eyebrow="Instant quote"
        title={
          <>
            Know the price <Accent>before</Accent> you design.
          </>
        }
        intro="No quote forms, no waiting. This is the same calculator that prices your cart and checkout."
      >
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.5rem] bg-line/40" />}>
          <QuoteSection />
        </Suspense>
      </Section>

      <Section
        id="how-it-works"
        tone="dark"
        eyebrow="How it works"
        title={
          <>
            From idea to print, <Accent>properly.</Accent>
          </>
        }
      >
        <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Timeline rail behind the step markers (desktop) */}
          <span
            aria-hidden="true"
            className="absolute top-13 right-[12%] left-[12%] hidden h-px bg-linear-to-r from-accent/0 via-accent/60 to-accent/0 lg:block"
          />
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              className="reveal group relative flex flex-col gap-4 rounded-[1.25rem] border border-paper/10 bg-paper/4 p-7 backdrop-blur transition-all duration-(--duration-base) ease-out-soft hover:-translate-y-1 hover:border-accent/50 hover:bg-paper/7"
            >
              <span
                aria-hidden="true"
                className="font-display text-7xl leading-none font-bold text-transparent transition-colors duration-(--duration-base) [-webkit-text-stroke:1.5px_rgba(245,241,232,0.45)] group-hover:[-webkit-text-stroke-color:var(--color-accent)]"
              >
                0{i + 1}
              </span>
              <h3 className="font-display text-[2rem] leading-tight font-semibold">{step.title}</h3>
              <p className="text-sm leading-relaxed text-paper/70">{step.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="gallery"
        eyebrow="Gallery"
        title={
          <>
            Work, by <Accent>product family.</Accent>
          </>
        }
        intro="Sample pieces to show what each division makes. Tap one to start your own."
      >
        <WorkGallery />
      </Section>
    </main>
  );
}

/* ------------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="grain relative isolate overflow-hidden bg-ink text-paper">
      {/* Full-bleed photo with a slow Ken Burns zoom, under a directional scrim */}
      <Image
        src={PHOTOS.stickers}
        alt=""
        fill
        preload
        placeholder="blur"
        sizes="100vw"
        className="animate-kenburns -z-20 object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(22,24,15,0.95)_0%,rgba(22,24,15,0.86)_42%,rgba(22,24,15,0.45)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-40 -left-24 -z-10 size-[30rem] rounded-full bg-accent/25 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pt-24 lg:pb-28">
        <div className="flex flex-col gap-6">
          <p
            style={stagger(0)}
            className="animate-fade-up w-fit rounded-full border border-paper/20 bg-paper/10 px-3 py-1 font-mono text-[11px] tracking-[0.2em] text-paper/80 uppercase backdrop-blur"
          >
            <span className="mr-2 inline-block size-1.5 animate-pulse rounded-full bg-success align-middle" />
            Instant prices · proof before print
          </p>
          <h1
            style={stagger(1)}
            className="animate-fade-up font-display text-6xl leading-[0.92] font-semibold tracking-[-0.01em] text-balance sm:text-7xl lg:text-[5.5rem]"
          >
            Custom print, <Accent>made properly.</Accent>
          </h1>
          <p style={stagger(2)} className="animate-fade-up max-w-lg text-lg text-paper/75">
            Stickers, race numbers, MTB boards, stamps, trophies and laser-cut work. Configure it,
            design it in your browser, approve a proof — and we print exactly that.
          </p>
          <div style={stagger(3)} className="animate-fade-up flex flex-wrap gap-3">
            <Link
              href="/#quote"
              className={cn(
                buttonVariants({ size: "lg" }),
                "shadow-[0_12px_30px_-10px_rgba(224,83,31,0.8)]",
              )}
            >
              Get an instant price
            </Link>
            <Link
              href="/#products"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "border-paper/30 bg-paper/10 text-paper backdrop-blur hover:border-paper",
              )}
            >
              Browse products
            </Link>
          </div>
          <dl
            style={stagger(4)}
            className="animate-fade-up mt-2 grid max-w-lg grid-cols-3 gap-4 border-t border-paper/15 pt-6"
          >
            {[
              ["6", "print divisions"],
              ["100+", "units: volume discounts"],
              ["v1, v2…", "versioned proofs"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-3xl font-semibold">{value}</dd>
                <dd className="text-xs text-paper/60">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div style={stagger(2)} className="animate-fade-up">
          <HeroArt priceLabel="250 stickers · ₹22.07 each" />
        </div>
      </div>
    </section>
  );
}

/** Full-bleed photo band with parallax: the "proof before print" promise. */
function ProofBand() {
  return (
    <section className="grain relative isolate overflow-hidden bg-ink py-28 text-paper lg:py-40">
      <Image
        src={PHOTOS.trophies}
        alt=""
        fill
        placeholder="blur"
        sizes="100vw"
        className="parallax -z-20 object-cover"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(22,24,15,0.55)_0%,rgba(22,24,15,0.9)_75%)]"
      />
      <div className="reveal mx-auto flex max-w-4xl flex-col items-center gap-6 px-5 text-center">
        <p className="font-mono text-[11px] tracking-[0.25em] text-accent uppercase">Our promise</p>
        <p className="font-display text-5xl leading-[1.02] font-semibold text-balance sm:text-6xl lg:text-7xl">
          Nothing prints until <Accent>you approve it.</Accent>
        </p>
        <p className="max-w-xl text-lg text-paper/75">
          Every order gets a proof — v1, v2, as many as it takes. The print files are made from the
          exact version you approve, at full resolution, with bleed.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3 font-mono text-xs">
          {["Proof v1 → v2 → approved", "300–1200 DPI print files", "Logged: who, what, when"].map(
            (chip) => (
              <span
                key={chip}
                className="rounded-full border border-paper/25 bg-paper/10 px-4 py-2 backdrop-blur"
              >
                {chip}
              </span>
            ),
          )}
        </div>
      </div>
    </section>
  );
}

function DivisionMarquee() {
  const items = [
    "Labels & Stickers",
    "Race & Event Numbers",
    "MTB Boards",
    "Stamps",
    "Trophies",
    "Laser-cut Work",
  ];
  return (
    <div aria-hidden="true" className="overflow-hidden border-b border-line bg-ink py-4 text-paper">
      <div className="animate-marquee flex w-max gap-10 hover:[animation-play-state:paused]">
        {[...items, ...items, ...items, ...items].map((item, i) => (
          <span
            key={i}
            className="flex items-center gap-10 font-display text-2xl font-medium italic whitespace-nowrap"
          >
            {item}
            <span className="text-xl text-accent">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Section({
  id,
  eyebrow,
  title,
  intro,
  tone = "paper",
  children,
}: {
  id: string;
  eyebrow: string;
  title: React.ReactNode;
  intro?: string;
  tone?: "paper" | "dark";
  children: React.ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "relative isolate overflow-hidden",
        dark ? "grain bg-ink text-paper" : "border-b border-line last:border-0",
      )}
    >
      {dark && (
        <div
          aria-hidden="true"
          className="absolute -top-32 right-0 -z-10 size-[34rem] rounded-full bg-accent/15 blur-3xl"
        />
      )}
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 py-20 lg:py-28">
        <header className="reveal flex max-w-2xl flex-col gap-3">
          <p className="font-mono text-[11px] tracking-[0.2em] text-accent uppercase">{eyebrow}</p>
          <h2
            id={`${id}-title`}
            className="font-display text-5xl leading-[1.02] font-semibold text-balance sm:text-6xl"
          >
            {title}
          </h2>
          {intro && (
            <p className={cn("text-lg", dark ? "text-paper/70" : "text-ink-muted")}>{intro}</p>
          )}
        </header>
        {children}
      </div>
    </section>
  );
}

/** One or two words in accent colour with a hand-drawn marker stroke (the brand's voice). */
function Accent({ children }: { children: React.ReactNode }) {
  return <span className="scribble">{children}</span>;
}

/* ---------------------------- data sections ---------------------------- */

/**
 * Catalogue read once per request and shared by the product hub and the quote.
 * Fresh on every request so admin edits show immediately.
 * TODO: `use cache` + cacheTag("catalog") once admin edits call revalidateTag.
 */
const getCatalog = cache(async () => {
  await connection(); // request-time: touches env and the network
  return listDivisionsWithProducts(createPublicDb());
});

async function DivisionGrid() {
  let divisions: CatalogDivision[];
  try {
    divisions = await getCatalog();
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      console.error(error);
      return <CatalogError />;
    }
    throw error;
  }

  if (divisions.length === 0) {
    return (
      <p className="rounded-card border border-line bg-paper-raised p-6 text-ink-muted">
        No product ranges are available yet.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {divisions.map((division) => {
        const photo = DIVISION_PHOTOS[division.slug];
        return (
          <li
            key={division.slug}
            className="reveal group relative isolate flex min-h-[24rem] flex-col overflow-hidden rounded-[1.25rem] bg-ink p-6 text-paper shadow-[0_24px_48px_-30px_rgba(22,24,15,0.7)] transition-transform duration-(--duration-base) ease-out-soft hover:-translate-y-1.5"
          >
            {photo && (
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="-z-20 object-cover transition-transform duration-[1200ms] ease-out-soft group-hover:scale-110"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/75 to-ink/10 transition-colors duration-(--duration-base)"
            />
            <div className="flex items-start justify-between">
              <span className="flex size-12 items-center justify-center rounded-2xl border border-paper/20 bg-paper/10 text-paper backdrop-blur transition-colors duration-(--duration-base) group-hover:border-accent group-hover:bg-accent">
                <DivisionIcon slug={division.slug} className="size-7" />
              </span>
              <span className="rounded-full border border-paper/20 bg-ink/40 px-2.5 py-1 font-mono text-[10px] text-paper/80 backdrop-blur">
                {division.products.length} {division.products.length === 1 ? "product" : "products"}
              </span>
            </div>
            <div className="mt-auto flex flex-col gap-1">
              <h3 className="font-display text-[2rem] leading-tight font-semibold">
                {division.name}
              </h3>
              {division.tagline && <p className="text-sm text-paper/75">{division.tagline}</p>}
            </div>
            <ul className="mt-5 flex flex-col gap-1 border-t border-paper/20 pt-4">
              {division.products.map((product) => (
                <li key={product.slug}>
                  <Link
                    href={`/products/${product.slug}`}
                    className={cn(
                      "group/link flex items-center justify-between rounded-control py-1 text-sm font-medium",
                      // One product: the whole card is the link (stretched hit area).
                      division.products.length === 1 &&
                        "after:absolute after:inset-0 after:content-['']",
                    )}
                  >
                    <span>{product.name}</span>
                    <span className="text-accent transition-transform duration-(--duration-base) group-hover/link:translate-x-1">
                      Configure →
                    </span>
                  </Link>
                </li>
              ))}
              {division.products.length === 0 && (
                <li className="text-sm text-paper/60">Coming soon</li>
              )}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

async function QuoteSection() {
  let products: { product: ConfigurableProduct; divisionSlug: string }[];
  try {
    const divisions = await getCatalog();
    const db = createPublicDb();
    const entries = divisions.flatMap((d) =>
      d.products.map((p) => ({ slug: p.slug, divisionSlug: d.slug })),
    );
    const loaded = await Promise.all(entries.map((e) => findProductBySlug(db, e.slug)));
    products = loaded.flatMap((product, i) =>
      product ? [{ product, divisionSlug: entries[i]!.divisionSlug }] : [],
    );
  } catch (error) {
    console.error(error);
    return <CatalogError />;
  }
  if (products.length === 0) return <CatalogError />;
  return <QuickQuote products={products} />;
}

function DivisionGridSkeleton() {
  return (
    <ul aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="min-h-56 animate-pulse rounded-card border border-line bg-line/40" />
      ))}
    </ul>
  );
}

function CatalogError() {
  return (
    <div role="alert" className="rounded-card border border-danger/40 bg-danger/5 p-6">
      <p className="font-medium text-danger">We couldn’t load the product ranges.</p>
      <p className="text-sm text-ink-muted">Please refresh in a moment.</p>
    </div>
  );
}
