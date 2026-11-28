/**
 * The configuration travels from the product page to the designer in the URL:
 *   /products/custom-stickers/design?w=50&h=50&o.material=vinyl&o.finish=gloss
 * Readable, shareable, and the server re-validates it (never trusted as-is).
 */

export type DesignLinkConfig = {
  widthMm: number | null;
  heightMm: number | null;
  options: Record<string, string>;
};

const OPTION_PREFIX = "o.";
const CODE_PATTERN = /^[a-z0-9-]{1,50}$/;

export function toDesignSearch(config: {
  widthMm?: number | null;
  heightMm?: number | null;
  options?: Readonly<Record<string, string>>;
}): string {
  const params = new URLSearchParams();
  if (config.widthMm) params.set("w", String(config.widthMm));
  if (config.heightMm) params.set("h", String(config.heightMm));
  for (const [group, value] of Object.entries(config.options ?? {})) {
    params.set(`${OPTION_PREFIX}${group}`, value);
  }
  return params.toString();
}

/** Parse Next.js searchParams. Unknown keys and malformed values are dropped. */
export function fromDesignSearch(
  params: Readonly<Record<string, string | string[] | undefined>>,
): DesignLinkConfig {
  const single = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  const dimension = (value: string | undefined) => {
    const n = Number(value);
    return value && Number.isFinite(n) && n > 0 ? n : null;
  };

  const options: Record<string, string> = {};
  for (const [key, raw] of Object.entries(params)) {
    if (!key.startsWith(OPTION_PREFIX)) continue;
    const group = key.slice(OPTION_PREFIX.length);
    const value = single(raw);
    if (CODE_PATTERN.test(group) && value && CODE_PATTERN.test(value)) options[group] = value;
  }

  return { widthMm: dimension(single(params.w)), heightMm: dimension(single(params.h)), options };
}
