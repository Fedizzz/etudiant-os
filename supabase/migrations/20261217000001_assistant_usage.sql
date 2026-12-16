-- Assistant IA : compteur de messages par utilisateur et par jour (limite appliquée par le serveur).
create table if not exists public.assistant_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.assistant_usage enable row level security;  -- aucune politique : accès uniquement par la fonction ci-dessous

create or replace function public.assistant_take(p_limit int) returns int
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d date := (now() at time zone 'utc')::date; c int;
begin
  if uid is null then raise exception 'non authentifié' using errcode = '28000'; end if;
  insert into public.assistant_usage as u (user_id, day, n) values (uid, d, 1)
    on conflict (user_id, day) do update set n = u.n + 1 returning u.n into c;
  if c > p_limit then
    update public.assistant_usage set n = p_limit where user_id = uid and day = d;
    return -1;  -- limite du jour atteinte
  end if;
  return p_limit - c;  -- messages restants aujourd'hui
end $$;
revoke all on function public.assistant_take(int) from public, anon;
grant execute on function public.assistant_take(int) to authenticated;
