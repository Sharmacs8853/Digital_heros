import type { StaticImageData } from "next/image";
import laserCut from "@/assets/photos/laser-cut.jpg";
import mtb from "@/assets/photos/mtb.jpg";
import raceNumbers from "@/assets/photos/race-numbers.jpg";
import stamps from "@/assets/photos/stamps.jpg";
import stickers from "@/assets/photos/stickers.jpg";
import trophies from "@/assets/photos/trophies.jpg";

/**
 * One photo per division (Unsplash, see assets/photos/CREDITS.md). Static imports
 * give next/image the real size and a blur placeholder for free.
 */
export const DIVISION_PHOTOS: Record<string, { src: StaticImageData; alt: string }> = {
  "labels-stickers": { src: stickers, alt: "Colourful printed stickers on a wall" },
  "race-event-numbers": { src: raceNumbers, alt: "Marathon runners wearing numbered race bibs" },
  "mtb-boards": { src: mtb, alt: "Mountain biker carving a corner on a forest trail" },
  stamps: { src: stamps, alt: "Wooden rubber stamp on a printed document" },
  trophies: { src: trophies, alt: "Rows of gold trophy cups" },
  "laser-cut": { src: laserCut, alt: "Laser cutting head working on a sheet" },
};

export const PHOTOS = { stickers, raceNumbers, mtb, stamps, trophies, laserCut };

/** Photo for a product (by slug), for thumbnails on account/cart pages. */
const PRODUCT_TO_PHOTO: Record<string, StaticImageData> = {
  "custom-stickers": stickers,
  "race-bibs": raceNumbers,
  "mtb-number-boards": mtb,
  "self-inking-stamp": stamps,
  "acrylic-trophy": trophies,
  "laser-cut-signage": laserCut,
};

export const productPhoto = (slug: string): StaticImageData => PRODUCT_TO_PHOTO[slug] ?? stickers;
