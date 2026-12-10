insert into public.brands (name, is_active)
values
  ('Powermax', true),
  ('Vell Max', true),
  ('Freevel', true),
  ('Jua Blaze Tech', true),
  ('Inccosolar', true),
  ('Light Happy Home', true),
  ('Torrock', true),
  ('Maxtek', true),
  ('DPLight', true),
  ('With', true),
  ('Mosi High Quality', true),
  ('Oushida', true),
  ('Tronic', true),
  ('Carl & Gilbert''s', true),
  ('GFM', true),
  ('AVC', true),
  ('ZY', true),
  ('HG Marcus', true)
on conflict (name) do update set is_active = excluded.is_active;
