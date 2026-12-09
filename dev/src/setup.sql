-- Sprout Hollow web: storage for game accounts and the shared rare-seed stock.
create table if not exists public.docs (
  col text not null check (col in ('accounts', 'rare')),
  id text not null check (char_length(id) between 1 and 64),
  data jsonb not null check (pg_column_size(data) < 300000),
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_col_updated on public.docs (col, updated_at desc);

alter table public.docs enable row level security;
grant select, insert, update on public.docs to anon, authenticated;

drop policy if exists "docs read" on public.docs;
drop policy if exists "docs insert" on public.docs;
drop policy if exists "docs update" on public.docs;
create policy "docs read" on public.docs for select to anon, authenticated using (true);
create policy "docs insert" on public.docs for insert to anon, authenticated with check (col = 'rare' or (data->>'u') = id);
create policy "docs update" on public.docs for update to anon, authenticated using (true) with check (col = 'rare' or (data->>'u') = id);

-- Stamps the time, and stops anyone from swapping out an account's password.
create or replace function public.docs_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.col = 'accounts'
     and ((new.data->>'h') is distinct from (old.data->>'h') or (new.data->>'salt') is distinct from (old.data->>'salt')) then
    raise exception 'account password cannot be changed';
  end if;
  return new;
end $$;
drop trigger if exists docs_guard on public.docs;
create trigger docs_guard before insert or update on public.docs for each row execute function public.docs_guard();
