-- Kardo — avis d'étudiants (modérés). Même principe que le reste : aucune écriture directe par les clients,
-- tout passe par des fonctions SECURITY DEFINER qui vérifient l'identité, l'ancienneté du compte et les droits.
--   * Un avis par compte, 5 jours d'ancienneté minimum, texte 20 à 400 caractères, consentement obligatoire.
--   * Un nouvel avis (ou une modification) est « pending » : il n'apparaît sur la landing qu'une fois approuvé par un admin.
--   * La landing lit uniquement public_reviews() : prénom d'affichage, filière, texte, note. Jamais l'e-mail ni l'identifiant.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 20 and 400),
  display_name text not null check (char_length(display_name) between 1 and 40),
  school text check (school is null or char_length(school) <= 60),
  consent boolean not null check (consent),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null
);
create index if not exists reviews_status on public.reviews (status, reviewed_at desc);
alter table public.reviews enable row level security;   -- aucune politique : accès uniquement par les fonctions ci-dessous
revoke all on public.reviews from public, anon, authenticated;

-- Mon avis (ou null).
create or replace function public.my_review() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(r) - 'user_id' - 'reviewed_by' from public.reviews r where r.user_id = auth.uid();
$$;

-- Envoyer / modifier mon avis. Repasse en « pending » à chaque modification.
create or replace function public.submit_review(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_active();
  v_rating int := (p ->> 'rating')::int;
  v_body text := btrim(coalesce(p ->> 'body', ''));
  v_name text := btrim(coalesce(p ->> 'display_name', ''));
  v_school text := nullif(btrim(coalesce(p ->> 'school', '')), '');
  v_created timestamptz;
begin
  select created_at into v_created from auth.users where id = uid;
  if v_created is null or v_created > now() - interval '5 days' then
    raise exception 'Tu pourras laisser un avis après 5 jours d''utilisation.' using errcode = '42501';
  end if;
  if v_rating is null or v_rating not between 1 and 5 then raise exception 'La note doit être comprise entre 1 et 5.' using errcode = '22023'; end if;
  if char_length(v_body) not between 20 and 400 then raise exception 'Ton avis doit faire entre 20 et 400 caractères.' using errcode = '22023'; end if;
  if char_length(v_name) not between 1 and 40 then raise exception 'Indique le prénom à afficher.' using errcode = '22023'; end if;
  if v_school is not null and char_length(v_school) > 60 then raise exception 'La filière est trop longue.' using errcode = '22023'; end if;
  if coalesce((p ->> 'consent')::boolean, false) is not true then raise exception 'Ton accord pour être cité est nécessaire.' using errcode = '22023'; end if;
  insert into public.reviews as r (user_id, rating, body, display_name, school, consent)
  values (uid, v_rating, v_body, v_name, v_school, true)
  on conflict (user_id) do update
    set rating = excluded.rating, body = excluded.body, display_name = excluded.display_name, school = excluded.school,
        status = 'pending', reviewed_at = null, reviewed_by = null, updated_at = now();
  return jsonb_build_object('status', 'pending');
end $$;

-- Retirer mon avis.
create or replace function public.delete_my_review() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_active();
  delete from public.reviews where user_id = auth.uid();
end $$;

-- Avis publics (approuvés seulement, sans identifiant), les plus récents d'abord.
create or replace function public.public_reviews() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select r.display_name as name, r.school, r.body as text, r.rating
    from public.reviews r where r.status = 'approved'
    order by r.reviewed_at desc nulls last limit 12
  ) x;
$$;

-- Administration : liste filtrable et décision.
create or replace function public.admin_list_reviews(p_status text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_admin();
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
    select r.id, r.rating, r.body, r.display_name, r.school, r.status, r.created_at, r.updated_at, r.user_id,
           (select u.email from auth.users u where u.id = r.user_id) as email
    from public.reviews r where p_status is null or r.status = p_status limit 200) x), '[]'::jsonb);
end $$;

create or replace function public.admin_set_review_status(p_id uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public._require_admin(); owner uuid;
begin
  if p_status not in ('pending', 'approved', 'rejected', 'hidden') then raise exception 'statut invalide' using errcode = '22023'; end if;
  update public.reviews set status = p_status, reviewed_at = now(), reviewed_by = me, updated_at = now()
    where id = p_id returning user_id into owner;
  if owner is null then raise exception 'avis introuvable' using errcode = 'P0002'; end if;
  perform public._audit('review_' || p_status, owner, null, jsonb_build_object('review', p_id), p_reason);
end $$;

revoke all on function public.my_review(), public.submit_review(jsonb), public.delete_my_review(), public.public_reviews(),
  public.admin_list_reviews(text), public.admin_set_review_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.public_reviews() to anon, authenticated;
grant execute on function public.my_review(), public.submit_review(jsonb), public.delete_my_review(),
  public.admin_list_reviews(text), public.admin_set_review_status(uuid, text, text) to authenticated;
