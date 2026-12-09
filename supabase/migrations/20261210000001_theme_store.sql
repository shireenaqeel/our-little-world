-- Theme Store v1: the first set of bundled themes. Their colours ship in the
-- app; these rows are what preferences and favourites point at.
insert into public.themes (slug, name, description, sort_order) values
  ('sunny-picnic', 'Sunny Picnic', 'Gingham, lemonade and a blanket in the park.', 1),
  ('midnight-letters', 'Midnight Letters', 'Ink-blue nights, gold wax seals and candlelight.', 2),
  ('seaside-postcard', 'Seaside Postcard', 'Sea glass, striped deckchairs and coral sunsets.', 3),
  ('lavender-fields', 'Lavender Fields', 'Soft purples, dried flowers and slow Sunday mornings.', 4),
  ('greenhouse', 'Greenhouse', 'Terracotta pots, ferns and morning light through glass.', 5)
on conflict (slug) do nothing;
