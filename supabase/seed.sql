-- =============================================================================
-- Seed data for local development and the demo deployment.
-- Prices are illustrative. The "custom-stickers" product reproduces the worked
-- example in docs/ENGINEERING_PLAN.md §3.2 (50×50 mm, vinyl, gloss, qty 250 → ₹5,516.50).
-- Test users are created by a script (Phase 1), not here, so passwords never live in SQL.
-- =============================================================================

insert into public.tax_rates (code, label, rate_bps, valid_from)
values ('STANDARD', 'GST', 1800, '2026-01-01');

insert into public.divisions (slug, name, tagline, sort_order) values
  ('labels-stickers',      'Labels & Stickers',    'Die-cut, kiss-cut and roll labels',       10),
  ('race-event-numbers',   'Race & Event Numbers', 'Bibs with variable data from your CSV',   20),
  ('mtb-boards',           'MTB Boards',           'Tough number boards for the trail',       30),
  ('stamps',               'Stamps',               'Self-inking and traditional stamps',      40),
  ('trophies',             'Trophies',             'Engraved awards that feel earned',        50),
  ('laser-cut',            'Laser-cut Work',       'Signage, shapes and parts cut to order',  60);

-- -----------------------------------------------------------------------------
-- Products
-- -----------------------------------------------------------------------------
with t as (select id from public.tax_rates where code = 'STANDARD')
insert into public.products
  (division_id, slug, name, summary, pricing_model, base_rate, min_unit_minor, setup_fee_minor,
   size_rules, qty_rules, print_spec, tax_rate_id)
select d.id, p.slug, p.name, p.summary, p.model::public.pricing_model, p.base_rate, p.min_unit, p.setup,
       p.size_rules::jsonb, p.qty_rules::jsonb, p.print_spec::jsonb, t.id
from t,
  (values
    ('labels-stickers', 'custom-stickers', 'Custom Stickers',
     'Any size from 20 mm to 500 mm, cut to shape.',
     'area', 0.80, 500, 0,
     '{"minWidthMm":20,"maxWidthMm":500,"minHeightMm":20,"maxHeightMm":500,"stepMm":1}',
     '{"min":10,"max":100000,"step":1}',
     '{"bleedMm":2,"dpi":300,"outputs":["pdf","png"],"safeMarginMm":2}'),
    ('race-event-numbers', 'race-bibs', 'Race Bibs',
     'Tear-proof bibs, numbered and named from your CSV.',
     'per_item', 18.00, 0, 50000,
     '{}',
     '{"min":25,"max":50000,"step":1}',
     '{"bleedMm":3,"dpi":300,"outputs":["pdf","png"],"safeMarginMm":5,"printArea":{"widthMm":200,"heightMm":150}}'),
    ('mtb-boards', 'mtb-number-boards', 'MTB Number Boards',
     'Weatherproof front plates in custom sizes.',
     'area', 0.60, 4000, 0,
     '{"minWidthMm":100,"maxWidthMm":300,"minHeightMm":100,"maxHeightMm":300,"stepMm":5}',
     '{"min":1,"max":5000,"step":1}',
     '{"bleedMm":3,"dpi":300,"outputs":["pdf","png"],"safeMarginMm":5}'),
    ('stamps', 'self-inking-stamp', 'Self-inking Stamp',
     'Crisp impressions for offices and makers.',
     'fixed', 450.00, 0, 0,
     '{}',
     '{"min":1,"max":500,"step":1}',
     '{"bleedMm":0,"dpi":1200,"outputs":["pdf","png"],"safeMarginMm":1,"printAreaByOption":{"size":{"s":{"widthMm":38,"heightMm":14},"m":{"widthMm":47,"heightMm":18},"l":{"widthMm":58,"heightMm":22}}}}'),
    ('trophies', 'acrylic-trophy', 'Acrylic Trophy',
     'Laser-engraved acrylic award on a wooden base.',
     'fixed', 1200.00, 0, 0,
     '{}',
     '{"min":1,"max":1000,"step":1}',
     '{"bleedMm":0,"dpi":600,"outputs":["pdf","png"],"safeMarginMm":5,"printArea":{"widthMm":120,"heightMm":150}}'),
    ('laser-cut', 'laser-cut-signage', 'Laser-cut Signage',
     'Custom shapes in ply or acrylic.',
     'area', 1.20, 15000, 0,
     '{"minWidthMm":50,"maxWidthMm":1000,"minHeightMm":50,"maxHeightMm":600,"stepMm":1}',
     '{"min":1,"max":2000,"step":1}',
     '{"bleedMm":0,"dpi":600,"outputs":["pdf","png"],"safeMarginMm":3}')
  ) as p(division_slug, slug, name, summary, model, base_rate, min_unit, setup, size_rules, qty_rules, print_spec)
join public.divisions d on d.slug = p.division_slug;

-- -----------------------------------------------------------------------------
-- Option groups
-- -----------------------------------------------------------------------------
insert into public.option_groups (product_id, code, label, input_type, sort_order)
select pr.id, g.code, g.label, g.input_type, g.sort_order
from (values
  ('custom-stickers',   'material', 'Material',      'swatch', 10),
  ('custom-stickers',   'finish',   'Finish',        'radio',  20),
  ('race-bibs',         'material', 'Material',      'radio',  10),
  ('mtb-number-boards', 'material', 'Material',      'radio',  10),
  ('self-inking-stamp', 'size',     'Stamp size',    'radio',  10),
  ('self-inking-stamp', 'ink',      'Ink colour',    'swatch', 20),
  ('acrylic-trophy',    'finish',   'Acrylic',       'radio',  10),
  ('acrylic-trophy',    'engraving','Engraving',     'radio',  20),
  ('laser-cut-signage', 'material', 'Material',      'swatch', 10)
) as g(product_slug, code, label, input_type, sort_order)
join public.products pr on pr.slug = g.product_slug;

-- -----------------------------------------------------------------------------
-- Option values (price_adder in ₹ per unit, multiplier applied to the base)
-- -----------------------------------------------------------------------------
insert into public.option_values (group_id, code, label, price_adder, price_multiplier, is_default, sort_order)
select og.id, v.code, v.label, v.adder, v.multiplier, v.is_default, v.sort_order
from (values
  ('custom-stickers',   'material', 'vinyl',       'White vinyl',          0.00, 1.00, true,  10),
  ('custom-stickers',   'material', 'clear',       'Clear vinyl',          0.00, 1.15, false, 20),
  ('custom-stickers',   'material', 'holographic', 'Holographic',          0.00, 1.40, false, 30),
  ('custom-stickers',   'finish',   'gloss',       'Gloss laminate',       2.00, 1.00, true,  10),
  ('custom-stickers',   'finish',   'matte',       'Matte laminate',       2.00, 1.00, false, 20),
  ('custom-stickers',   'finish',   'none',        'No laminate',          0.00, 1.00, false, 30),
  ('race-bibs',         'material', 'tyvek',       'Tyvek (tear-proof)',   0.00, 1.00, true,  10),
  ('race-bibs',         'material', 'paper',       'Coated paper',         0.00, 0.70, false, 20),
  ('mtb-number-boards', 'material', 'pp',          'Polypropylene 1 mm',   0.00, 1.00, true,  10),
  ('mtb-number-boards', 'material', 'acm',         'Aluminium composite',  0.00, 1.80, false, 20),
  ('self-inking-stamp', 'size',     's',           '38 × 14 mm',           0.00, 1.00, true,  10),
  ('self-inking-stamp', 'size',     'm',           '47 × 18 mm',           0.00, 1.30, false, 20),
  ('self-inking-stamp', 'size',     'l',           '58 × 22 mm',           0.00, 1.60, false, 30),
  ('self-inking-stamp', 'ink',      'black',       'Black',                0.00, 1.00, true,  10),
  ('self-inking-stamp', 'ink',      'blue',        'Blue',                 0.00, 1.00, false, 20),
  ('self-inking-stamp', 'ink',      'red',         'Red',                  0.00, 1.00, false, 30),
  ('acrylic-trophy',    'finish',   'clear',       'Clear',                0.00, 1.00, true,  10),
  ('acrylic-trophy',    'finish',   'frosted',     'Frosted',              0.00, 1.10, false, 20),
  ('acrylic-trophy',    'engraving','logo',        'Logo only',            0.00, 1.00, true,  10),
  ('acrylic-trophy',    'engraving','logo-text',   'Logo + personalised text', 150.00, 1.00, false, 20),
  ('laser-cut-signage', 'material', 'birch-3mm',   'Birch ply 3 mm',       0.00, 1.00, true,  10),
  ('laser-cut-signage', 'material', 'acrylic-3mm', 'Acrylic 3 mm',         0.00, 1.50, false, 20)
) as v(product_slug, group_code, code, label, adder, multiplier, is_default, sort_order)
join public.products pr on pr.slug = v.product_slug
join public.option_groups og on og.product_id = pr.id and og.code = v.group_code;

-- -----------------------------------------------------------------------------
-- Volume tiers (bps: 1000 = 10 %)
-- -----------------------------------------------------------------------------
insert into public.volume_tiers (product_id, min_qty, discount_bps)
select pr.id, t.min_qty, t.bps
from (values
  ('custom-stickers',   100,  1000),
  ('custom-stickers',   250,  1500),
  ('custom-stickers',   500,  2000),
  ('race-bibs',         100,  1000),
  ('race-bibs',         500,  2000),
  ('race-bibs',         1000, 2500),
  ('mtb-number-boards', 50,   1000),
  ('mtb-number-boards', 200,  1500),
  ('self-inking-stamp', 10,   500),
  ('self-inking-stamp', 50,   1000),
  ('acrylic-trophy',    10,   500),
  ('acrylic-trophy',    50,   1200),
  ('laser-cut-signage', 10,   500),
  ('laser-cut-signage', 50,   1000)
) as t(product_slug, min_qty, bps)
join public.products pr on pr.slug = t.product_slug;

-- Seeding options/tiers bumped pricing_version via triggers; reset to 1 for a clean start.
update public.products set pricing_version = 1;
