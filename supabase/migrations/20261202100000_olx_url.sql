-- =============================================================================
-- Poveznica na OLX trgovinu salona (prikaz uz Instagram i Facebook)
-- Može se promijeniti u adminu → Postavke → Društvene mreže i poruke.
-- =============================================================================
alter table public.site_settings
  add column if not exists olx_url text
  check (olx_url ~ '^https://' and char_length(olx_url) <= 300);

update public.site_settings
set olx_url = 'https://olx.ba/shops/DEAautocentar/aktivni'
where id = 1 and olx_url is null;
