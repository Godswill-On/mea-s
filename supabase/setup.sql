-- MEA'S AURA: run this ONCE in Supabase -> SQL Editor -> New query -> Run.
-- It is safe to run again.
--
-- BEFORE YOU RUN IT: change  YOUR_EMAIL_HERE  in section 2 to the email you will sign in with.
-- Only that email can add, edit or delete tees. Everyone else can only look.

-- 1. Tees -----------------------------------------------------------------
create table if not exists public.tees (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 60),
  price      numeric not null check (price >= 0),
  gender     text not null check (gender in ('male', 'female', 'unisex')),
  sizes      text[] not null check (cardinality(sizes) > 0),
  note       text not null default '' check (char_length(note) <= 90),
  image      text not null default '',
  sold_out   boolean not null default false,
  sample     boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id       int primary key check (id = 1),
  currency text not null default '₦' check (char_length(currency) <= 4),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,20}$'),
  -- contact details shown on the Contact us section and in the footer
  contact_email text not null default '' check (char_length(contact_email) <= 120),
  contact_phone text not null default '' check (char_length(contact_phone) <= 30),
  instagram     text not null default '' check (char_length(instagram) <= 120),
  tiktok        text not null default '' check (char_length(tiktok) <= 120),
  facebook      text not null default '' check (char_length(facebook) <= 120),
  twitter       text not null default '' check (char_length(twitter) <= 120),
  address       text not null default '' check (char_length(address) <= 160),
  hours         text not null default '' check (char_length(hours) <= 120)
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- 2. Who the admin is ------------------------------------------------------
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;   -- no policies: nobody can read the list directly

insert into public.admins (email) values (lower('YOUR_EMAIL_HERE')) on conflict do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- 3. Permissions (row-level security) --------------------------------------
alter table public.tees enable row level security;
alter table public.settings enable row level security;

drop policy if exists "anyone reads tees" on public.tees;
create policy "anyone reads tees" on public.tees for select to anon, authenticated using (true);
drop policy if exists "admin adds tees" on public.tees;
create policy "admin adds tees" on public.tees for insert to authenticated with check (public.is_admin());
drop policy if exists "admin edits tees" on public.tees;
create policy "admin edits tees" on public.tees for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes tees" on public.tees;
create policy "admin deletes tees" on public.tees for delete to authenticated using (public.is_admin());

drop policy if exists "anyone reads settings" on public.settings;
create policy "anyone reads settings" on public.settings for select to anon, authenticated using (true);
drop policy if exists "admin edits settings" on public.settings;
create policy "admin edits settings" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4. Photos ----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tee-photos', 'tee-photos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "admin uploads photos" on storage.objects;
create policy "admin uploads photos" on storage.objects for insert to authenticated with check (bucket_id = 'tee-photos' and public.is_admin());
drop policy if exists "admin updates photos" on storage.objects;
create policy "admin updates photos" on storage.objects for update to authenticated using (bucket_id = 'tee-photos' and public.is_admin());
drop policy if exists "admin deletes photos" on storage.objects;
create policy "admin deletes photos" on storage.objects for delete to authenticated using (bucket_id = 'tee-photos' and public.is_admin());

-- 5. Two sample tees (only when the table is empty) ---------------------------
insert into public.tees (name, price, gender, sizes, note, image, sample)
select * from (values
  ('Signature Logo Tee', 15000, 'male',   array['S','M','L','XL','XXL'], 'Heavyweight white cotton',       '/images/male.jpg',   true),
  ('Signature Logo Tee', 15000, 'female', array['XS','S','M','L','XL'],  'Soft white cotton, relaxed fit', '/images/female.jpg', true)
) as v(name, price, gender, sizes, note, image, sample)
where not exists (select 1 from public.tees);
