-- ALREADY RAN setup.sql BEFORE THE CONTACT US UPDATE? Run this once in Supabase -> SQL Editor.
-- It adds the contact columns to your settings table. Safe to run again. (A brand-new project does not need it:
-- the updated setup.sql already includes these columns.)

alter table public.settings
  add column if not exists contact_email text not null default '' check (char_length(contact_email) <= 120),
  add column if not exists contact_phone text not null default '' check (char_length(contact_phone) <= 30),
  add column if not exists instagram     text not null default '' check (char_length(instagram) <= 120),
  add column if not exists tiktok        text not null default '' check (char_length(tiktok) <= 120),
  add column if not exists facebook      text not null default '' check (char_length(facebook) <= 120),
  add column if not exists twitter       text not null default '' check (char_length(twitter) <= 120),
  add column if not exists address       text not null default '' check (char_length(address) <= 160),
  add column if not exists hours         text not null default '' check (char_length(hours) <= 120);
