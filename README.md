# Command Center

A personal command center for work, training and Year 31 goals. It's a Progressive Web App: install it from Safari (iPhone and iPad) or Chrome/Edge (computer).

- Plain HTML, CSS and JavaScript. No build step.
- Hosted on GitHub Pages from the `main` branch.

## Build status

- [x] 2.1 Shell and look (sample data)
- [x] 2.2 To-dos (saved on each device)
- [x] 2.3 Meetings (agenda, notes, AI: lines become to-dos)
- [x] 2.4 Training (12-week plan, Training mode with rest + interval timers, progress charts)
- [x] 2.5 Goals engine (Year 31 setup is imported privately, never in this public code)
- [ ] 2.5b Stocks: live-ish holdings and watchlist (Finnhub)
- [ ] 2.6 Home dashboard on real data
- [x] 2.6a Week: plan the week + weekly review
- [x] 2.6d Reading (Goals → Reading): books, pages per day; logging pages checks the Year 31 reading habit
- [x] 2.6c Look: background pictures behind glass panels (assets/bg are original art made for this app; "My photo" stays on the device)
- [x] 2.6b Projects (next step per project) + People (running agenda per person), inside the To-dos tab (top 3 for next week)
- [x] 3 Sync across devices (Supabase, email code sign-in), offline mode, backup file + 7-day reminder + daily snapshots

## Supabase setup (one time)
Run this in Supabase → SQL Editor. It creates one private table; Row Level Security means each signed-in person only ever sees their own rows.

```sql
create table public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  server_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.items enable row level security;
create policy "own rows" on public.items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create function public.set_server_at() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.server_at := now();
  return new;
end $$;
create trigger items_server_at before insert or update on public.items
  for each row execute function public.set_server_at();
create index items_server_at_idx on public.items (user_id, server_at);
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.items to authenticated;
```

Already ran the first part (it says `relation "items" already exists`)? Run just the two `grant` lines. Newer Supabase projects don't open new tables to signed-in users until you grant it.

Sign-in works with the link Supabase emails by default: tap it on the device, or copy it and paste it into the app's code box. Optional: Authentication → Emails → "Magic Link" and "Confirm signup": add `Your code: {{ .Token }}` so the email also carries a 6-digit code.
Also set Authentication → URL Configuration → Site URL to the app's address, so a tapped link comes back to the app.

## Releasing an update
Change the version string in **both** `sw.js` (`VERSION`) and `index.html` (every `?v=`) to the same new value. Devices then fetch the matching files and reload once on their own.
