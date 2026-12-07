import Image from "next/image";
import Link from "next/link";
import laserCut from "@/assets/photos/laser-cut.jpg";
import { buttonVariants, Logo } from "@/components/atoms";
import { DIVISION_LINKS, MAIN_NAV } from "@/lib/site";

const PROMISES = [
  "A proof before every print",
  "Prices include GST — no surprises",
  "Volume discounts applied automatically",
  "Print-ready files checked on our side",
];

const linkClass =
  "text-sm text-paper/70 transition-colors duration-(--duration-fast) hover:text-paper";

/** Organism: site footer. Static (no data), so it is part of every page's instant shell. */
export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-paper">
      {/* Call to action band, over a darkened workshop photo */}
      <div className="relative isolate overflow-hidden border-b border-paper/10">
        <Image
          src={laserCut}
          alt=""
          fill
          placeholder="blur"
          sizes="100vw"
          className="-z-20 object-cover object-[50%_70%] opacity-60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(22,24,15,0.96)_0%,rgba(22,24,15,0.85)_55%,rgba(22,24,15,0.6)_100%)]"
        />
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-16 md:flex-row md:items-center lg:py-20">
          <p className="max-w-3xl font-display text-4xl leading-tight font-semibold text-balance sm:text-5xl">
            Got a job in mind? <span className="scribble">Price it in seconds.</span>
          </p>
          <Link href="/#quote" className={buttonVariants({ size: "lg" })}>
            Get an instant price
          </Link>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="flex flex-col gap-4">
          <Link href="/" className="group w-fit" aria-label="Digital Heroes — home">
            <Logo tone="light" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-paper/70">
            One print house, six divisions. Configure it, design it in your browser, approve a proof
            — and we print exactly that.
          </p>
        </div>

        <nav aria-label="Products" className="flex flex-col gap-3">
          <p className="font-mono text-[11px] tracking-[0.2em] text-paper/50 uppercase">Products</p>
          {DIVISION_LINKS.map((d) => (
            <Link key={d.href} href={d.href} className={linkClass}>
              {d.label}
            </Link>
          ))}
        </nav>

        <nav aria-label="Explore" className="flex flex-col gap-3">
          <p className="font-mono text-[11px] tracking-[0.2em] text-paper/50 uppercase">Explore</p>
          {MAIN_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={linkClass}>
              {item.label}
            </Link>
          ))}
          <Link href="/account" className={linkClass}>
            My account
          </Link>
          <Link href="/cart" className={linkClass}>
            Cart
          </Link>
        </nav>

        <div className="flex flex-col gap-3">
          <p className="font-mono text-[11px] tracking-[0.2em] text-paper/50 uppercase">
            Our promise
          </p>
          <ul className="flex flex-col gap-2.5">
            {PROMISES.map((p) => (
              <li key={p} className="flex gap-2 text-sm text-paper/80">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent"
                />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-paper/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 font-mono text-[11px] tracking-wide text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Digital Heroes. All prices in INR, GST included.</p>
          <p>Payments secured by Stripe · Made for makers</p>
        </div>
      </div>
    </footer>
  );
}
