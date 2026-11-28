-- =============================================================================
-- 0004 · Print areas for the web-to-print designer (ADR-014)
--
-- Data-only migration: adds keys to products.print_spec (jsonb). No new columns,
-- and print_spec is not price-affecting, so pricing_version is NOT bumped.
--
--   safeMarginMm       every element must stay this far inside the trim edge
--   printArea          fixed canvas for products without customer-chosen size
--   printAreaByOption  canvas per option value, e.g. stamp size S / M / L
-- Area-priced products take their canvas from the customer's width × height.
--
-- Fresh databases get the same values from seed.sql.
-- =============================================================================

update public.products
set print_spec = print_spec || '{"safeMarginMm": 2}'::jsonb
where slug = 'custom-stickers';

update public.products
set print_spec = print_spec || '{"safeMarginMm": 5, "printArea": {"widthMm": 200, "heightMm": 150}}'::jsonb
where slug = 'race-bibs';

update public.products
set print_spec = print_spec || '{"safeMarginMm": 5}'::jsonb
where slug = 'mtb-number-boards';

update public.products
set print_spec = print_spec || '{
  "safeMarginMm": 1,
  "printAreaByOption": {"size": {
    "s": {"widthMm": 38, "heightMm": 14},
    "m": {"widthMm": 47, "heightMm": 18},
    "l": {"widthMm": 58, "heightMm": 22}
  }}
}'::jsonb
where slug = 'self-inking-stamp';

update public.products
set print_spec = print_spec || '{"safeMarginMm": 5, "printArea": {"widthMm": 120, "heightMm": 150}}'::jsonb
where slug = 'acrylic-trophy';

update public.products
set print_spec = print_spec || '{"safeMarginMm": 3}'::jsonb
where slug = 'laser-cut-signage';
