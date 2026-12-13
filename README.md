# Kyantra Tech

A mobile-first portfolio and admin workspace built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, and Supabase.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_ADMIN_LOGIN_EMAIL
npm run dev
```

The public storefront can also run without Supabase in preview mode. Live publishing, comments, and the admin console require the database setup below. The Supabase anon key is intended for browser use; enable the Row Level Security policies below and never put a service-role key in the Vite environment.

## Supabase setup

1. Create a Supabase project and copy its project URL and **anon / publishable key** into `.env`.
2. In **Authentication → Providers**, enable Email/Password. Create an admin Auth user with the email in `VITE_ADMIN_LOGIN_EMAIL` (defaults to `kyantra@kyantra.tech`) and choose its password in the Supabase Dashboard. The portal username defaults to `kyantra`; the password is never embedded in the frontend.
3. Run this SQL in the Supabase SQL Editor:

```sql
create extension if not exists pgcrypto;

create table if not exists public.site_stats (
  id integer primary key check (id = 1),
  completed_projects integer not null default 0 check (completed_projects >= 0)
);
insert into public.site_stats (id, completed_projects)
values (1, 0)
on conflict (id) do nothing;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null check (char_length(description) between 1 and 2000),
  category text not null check (category in (
    'Hardware Projects',
    'Software Projects',
    'Hardware + Software Projects'
  )),
  tech_stack text[] not null default '{}',
  media jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  comment text not null check (char_length(comment) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.kyantra_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.admin_security (
  login_name text primary key,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.site_stats enable row level security;
alter table public.projects enable row level security;
alter table public.project_comments enable row level security;
alter table public.kyantra_admins enable row level security;
alter table public.admin_security enable row level security;

create or replace function public.is_kyantra_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.kyantra_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_kyantra_admin() from public;
grant execute on function public.is_kyantra_admin() to anon, authenticated;

create policy "Public can read project count"
on public.site_stats for select to anon, authenticated using (true);
create policy "Admins can update project count"
on public.site_stats for all to authenticated
using ((select public.is_kyantra_admin()))
with check ((select public.is_kyantra_admin()));

create policy "Public can read projects"
on public.projects for select to anon, authenticated using (true);
create policy "Admins can manage projects"
on public.projects for all to authenticated
using ((select public.is_kyantra_admin()))
with check ((select public.is_kyantra_admin()));

create policy "Public can read comments"
on public.project_comments for select to anon, authenticated using (true);
create policy "Visitors can post comments"
on public.project_comments for insert to anon, authenticated
with check (
  char_length(trim(name)) between 1 and 60
  and char_length(trim(comment)) between 1 and 500
);
create policy "Admins can moderate comments"
on public.project_comments for delete to authenticated
using ((select public.is_kyantra_admin()));

create or replace function public.admin_login_allowed(login_name text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select login_name = 'kyantra'
    and not exists (
      select 1 from public.admin_security
      where admin_security.login_name = 'kyantra'
        and admin_security.locked_until > now()
    );
$$;

create or replace function public.record_admin_login_failure(login_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare next_attempts integer;
begin
  if login_name <> 'kyantra' then
    return;
  end if;
  insert into public.admin_security (login_name, failed_attempts, locked_until, updated_at)
  values ('kyantra', 1, null, now())
  on conflict (login_name) do update set
    failed_attempts = case
      when public.admin_security.locked_until > now() then public.admin_security.failed_attempts
      when public.admin_security.locked_until is not null then 1
      else public.admin_security.failed_attempts + 1
    end,
    locked_until = case
      when public.admin_security.locked_until > now() then public.admin_security.locked_until
      when public.admin_security.locked_until is not null then null
      else public.admin_security.locked_until
    end,
    updated_at = now()
  returning failed_attempts into next_attempts;

  if next_attempts >= 5 then
    update public.admin_security
    set locked_until = now() + interval '15 minutes', updated_at = now()
    where public.admin_security.login_name = 'kyantra';
  end if;
end;
$$;

create or replace function public.clear_admin_login_failures(login_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_kyantra_admin()) or login_name <> 'kyantra' then
    raise exception 'not authorized';
  end if;
  delete from public.admin_security where public.admin_security.login_name = 'kyantra';
end;
$$;

revoke all on function public.admin_login_allowed(text) from public;
revoke all on function public.record_admin_login_failure(text) from public;
revoke all on function public.clear_admin_login_failures(text) from public;
grant execute on function public.admin_login_allowed(text) to anon, authenticated;
grant execute on function public.record_admin_login_failure(text) to anon, authenticated;
grant execute on function public.clear_admin_login_failures(text) to authenticated;

grant select on public.site_stats, public.projects, public.project_comments to anon, authenticated;
grant insert on public.project_comments to anon, authenticated;
grant insert, update, delete on public.site_stats, public.projects, public.project_comments to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- Only service-role SQL/editor access can provision an admin account:
-- insert into public.kyantra_admins (user_id)
-- select id from auth.users where email = 'your-admin-email@example.com';

-- Turn on Realtime for tables used by the storefront and admin UI.
alter publication supabase_realtime add table public.projects;
alter publication supabase_realtime add table public.project_comments;
alter publication supabase_realtime add table public.site_stats;
```

4. Create the storage bucket named **`kyantra-media`** in **Storage** and mark it **Public** so portfolio images and videos can be displayed to visitors.
5. Add these Storage policies (or run them in SQL). They allow everyone to view uploaded media, and only the provisioned admin to upload, replace, or delete files:

```sql
create policy "Public can view Kyantra media"
on storage.objects for select to anon, authenticated
using (bucket_id = 'kyantra-media');

create policy "Admins can upload Kyantra media"
on storage.objects for insert to authenticated
with check (bucket_id = 'kyantra-media' and (select public.is_kyantra_admin()));

create policy "Admins can update Kyantra media"
on storage.objects for update to authenticated
using (bucket_id = 'kyantra-media' and (select public.is_kyantra_admin()))
with check (bucket_id = 'kyantra-media' and (select public.is_kyantra_admin()));

create policy "Admins can delete Kyantra media"
on storage.objects for delete to authenticated
using (bucket_id = 'kyantra-media' and (select public.is_kyantra_admin()));
```

6. In the Supabase SQL Editor, run the admin provisioning statement in the SQL comments above using the email of the Auth user you created. Do not expose a service-role key to the frontend.
7. Set the same Auth email in `VITE_ADMIN_LOGIN_EMAIL`. The username field is pre-filled as `kyantra`; use the password configured for that Auth user.

The admin portal checks failed sign-ins in both browser local storage and the `admin_security` table. Supabase Auth remains the credential authority; the database-backed lockout RPC is an additional throttle, not a replacement for Auth/MFA or provider-level rate limiting.

## Media and demo content

The three category cover illustrations are local SVG assets under `public/images/`. They are original vector artwork and work offline. In preview mode, the storefront shows sample case studies; publishing and shared comments become active after Supabase is configured.

## Build

```powershell
npm run build
```
