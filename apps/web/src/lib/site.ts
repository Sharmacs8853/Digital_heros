/**
 * Site-wide navigation, shared by the header and footer so they never drift apart.
 * Division links point at each range's lead product (seed data); the home page's
 * product hub stays the source of truth for the live catalogue.
 */

export const MAIN_NAV = [
  { href: "/#products", label: "Products" },
  { href: "/#quote", label: "Instant quote" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#gallery", label: "Gallery" },
] as const;

export const DIVISION_LINKS = [
  { href: "/products/custom-stickers", label: "Labels & Stickers" },
  { href: "/products/race-bibs", label: "Race & Event Numbers" },
  { href: "/products/mtb-number-boards", label: "MTB Boards" },
  { href: "/products/self-inking-stamp", label: "Stamps" },
  { href: "/products/acrylic-trophy", label: "Trophies" },
  { href: "/products/laser-cut-signage", label: "Laser-cut Work" },
] as const;
