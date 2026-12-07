"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

type Family = "stickers" | "numbers" | "mtb" | "stamps" | "trophies" | "laser";

const FAMILIES: { id: Family | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "stickers", label: "Labels & Stickers" },
  { id: "numbers", label: "Race Numbers" },
  { id: "mtb", label: "MTB Boards" },
  { id: "stamps", label: "Stamps" },
  { id: "trophies", label: "Trophies" },
  { id: "laser", label: "Laser-cut" },
];

type Piece = {
  family: Family;
  title: string;
  spec: string;
  href: string;
  art: ReactNode;
};

/* ---- Sample pieces, drawn in CSS (illustrative, not customer photos) ---- */

const PIECES: Piece[] = [
  {
    family: "stickers",
    title: "Café round stickers",
    spec: "60 mm · white vinyl · matte",
    href: "/products/custom-stickers",
    art: (
      <div className="flex size-32 items-center justify-center rounded-full bg-[#2f4a3a] text-center text-[#f3e7cf] shadow-md">
        <div>
          <p className="font-display text-2xl leading-none font-extrabold">Brew&amp;Co</p>
          <p className="mt-1 font-mono text-[8px] tracking-[0.3em]">EST · 2019</p>
        </div>
      </div>
    ),
  },
  {
    family: "stickers",
    title: "Holographic laptop sticker",
    spec: "80 × 50 mm · holographic",
    href: "/products/custom-stickers",
    art: (
      <div className="flex h-24 w-36 items-center justify-center rounded-2xl bg-[linear-gradient(120deg,#c7f0ff,#f6c7ff,#fff3b0,#c7ffd8)] font-display text-xl font-bold text-ink shadow-md">
        build&nbsp;&gt;
      </div>
    ),
  },
  {
    family: "numbers",
    title: "Marathon bibs",
    spec: "200 × 150 mm · Tyvek · CSV merge",
    href: "/products/race-bibs",
    art: (
      <div className="w-40 rounded-lg border border-line bg-white p-3 shadow-md">
        <p className="font-mono text-[8px] tracking-[0.25em] text-ink-muted">HILL 21K</p>
        <p className="font-display text-5xl leading-none font-bold">117</p>
        <div className="mt-2 h-1.5 rounded bg-info" />
      </div>
    ),
  },
  {
    family: "numbers",
    title: "School sports day",
    spec: "Coated paper · names from CSV",
    href: "/products/race-bibs",
    art: (
      <div className="w-40 rounded-lg bg-[#ffd23f] p-3 shadow-md">
        <p className="font-display text-4xl leading-none font-bold">B-08</p>
        <p className="mt-1 text-[10px] font-semibold">RAVI · HOUSE BLUE</p>
      </div>
    ),
  },
  {
    family: "mtb",
    title: "Enduro front plate",
    spec: "200 × 180 mm · polypropylene",
    href: "/products/mtb-number-boards",
    art: (
      <div className="flex h-28 w-36 items-center justify-center rounded-[40%_40%_30%_30%] bg-ink text-paper shadow-md">
        <span className="font-display text-5xl font-bold">27</span>
      </div>
    ),
  },
  {
    family: "stamps",
    title: "Office address stamp",
    spec: "47 × 18 mm · blue ink",
    href: "/products/self-inking-stamp",
    art: (
      <div className="-rotate-3 rounded border-2 border-info px-3 py-2 text-info">
        <p className="font-display text-sm font-bold tracking-wider">RAO &amp; SONS</p>
        <p className="font-mono text-[9px]">12 MG ROAD · PUNE</p>
      </div>
    ),
  },
  {
    family: "trophies",
    title: "Annual award",
    spec: "Frosted acrylic · engraved",
    href: "/products/acrylic-trophy",
    art: (
      <div className="flex flex-col items-center">
        <div className="flex h-24 w-20 items-center justify-center rounded-t-[2.5rem] border border-white/80 bg-white/40 text-center shadow-md backdrop-blur">
          <p className="font-display text-sm leading-tight font-bold">
            Best
            <br />
            Rookie
          </p>
        </div>
        <div className="h-4 w-24 rounded-sm bg-[#7a4f2b]" />
      </div>
    ),
  },
  {
    family: "laser",
    title: "Shop sign",
    spec: "Birch ply 3 mm · laser-cut",
    href: "/products/laser-cut-signage",
    art: (
      <div className="rounded-lg bg-[#d9b382] px-5 py-3 shadow-md">
        <p className="font-display text-3xl font-bold tracking-tight text-[#5a3b1c]">OPEN</p>
      </div>
    ),
  },
];

/** PRD §12: a gallery of work, organised by product family. */
export function WorkGallery() {
  const [family, setFamily] = useState<Family | "all">("all");
  const shown = PIECES.filter((p) => family === "all" || p.family === family);

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Product family"
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1"
      >
        {FAMILIES.map((f) => (
          <button
            key={f.id}
            role="tab"
            type="button"
            aria-selected={family === f.id}
            onClick={() => setFamily(f.id)}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-(--duration-fast)",
              family === f.id
                ? "border-ink bg-ink text-paper"
                : "border-line bg-paper-raised text-ink-muted hover:border-ink-muted hover:text-ink",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((piece, i) => (
          <li
            key={piece.title}
            className="animate-fade-up"
            style={{ "--i": i } as React.CSSProperties}
          >
            <Link
              href={piece.href}
              className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-paper-raised transition-all duration-(--duration-base) ease-out-soft hover:-translate-y-1 hover:border-ink hover:shadow-[0_20px_40px_-24px_rgba(22,24,15,0.45)]"
            >
              <div className="bg-mat flex h-48 items-center justify-center bg-paper transition-transform duration-(--duration-slow) ease-out-soft group-hover:scale-[1.04]">
                {piece.art}
              </div>
              <div className="flex flex-col gap-0.5 border-t border-line p-4">
                <p className="font-medium">{piece.title}</p>
                <p className="font-mono text-[11px] text-ink-muted">{piece.spec}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
