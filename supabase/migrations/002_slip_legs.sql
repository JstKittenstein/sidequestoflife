-- sidequestoflife: auto slip reference, match legs, automatic settlement.
-- Run ONCE in Supabase SQL Editor, after supabase_setup.sql. Safe to re-run.
begin;

alter table public.bet_legs add column if not exists position integer not null default 0;

create table if not exists public.slip_counters (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  last integer not null,
  primary key (user_id, day)
);
alter table public.slip_counters enable row level security;
revoke all on public.slip_counters from anon, authenticated;

-- Legs drive settlement (money), so the browser may only read them; writes go through the RPCs below.
drop policy if exists own_rows on public.bet_legs;
create policy own_rows on public.bet_legs for select using (user_id = auth.uid());
revoke insert, update, delete on public.bet_legs from anon, authenticated;

-- Data API access (new Supabase projects no longer grant this automatically).
grant usage on schema public to authenticated;
grant select on public.accounts, public.transactions, public.ledger_entries, public.bet_slips,
  public.bet_legs, public.audit_logs, public.balance_snapshots to authenticated;
grant select, insert, update on public.profiles, public.risk_limits to authenticated;
grant select, insert, update, delete on public.import_jobs, public.attachments to authenticated;

create or replace function public.next_slip_reference(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Jakarta')::date; n integer; ref text;
begin
  loop
    insert into slip_counters(user_id, day, last) values (p_user, d, 1)
      on conflict (user_id, day) do update set last = slip_counters.last + 1
      returning last into n;
    ref := 'SLIP-' || to_char(d, 'YYYYMMDD') || '-' || case when n < 10000 then lpad(n::text, 4, '0') else n::text end;
    exit when not exists (select 1 from bet_slips where user_id = p_user and reference = ref);
  end loop;
  return ref;
end $$;

-- Insert new legs, update pending ones. Legs that already have a result are never changed.
create or replace function public.save_slip_legs(p_user uuid, p_slip uuid, p_legs jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare leg jsonb; i integer := 0; lid uuid; keep uuid[] := '{}';
begin
  if p_legs is null or jsonb_typeof(p_legs) <> 'array' then raise exception 'Invalid match list'; end if;
  for leg in select * from jsonb_array_elements(p_legs) loop
    i := i + 1;
    if coalesce(trim(leg->>'home_team'), '') = '' or coalesce(trim(leg->>'away_team'), '') = ''
       or coalesce(trim(leg->>'selection'), '') = '' or coalesce((leg->>'odds')::numeric, 0) < 1 then
      raise exception 'Match %: teams, selection and odds (at least 1) are required', i;
    end if;
    lid := nullif(leg->>'id', '')::uuid;
    if lid is null then
      insert into bet_legs(user_id, slip_id, home_team, away_team, market, selection, odds, position)
      values (p_user, p_slip, trim(leg->>'home_team'), trim(leg->>'away_team'), nullif(trim(leg->>'market'), ''),
              trim(leg->>'selection'), (leg->>'odds')::numeric, i)
      returning id into lid;
    else
      if not exists (select 1 from bet_legs where id = lid and slip_id = p_slip and user_id = p_user) then
        raise exception 'Match not found';
      end if;
      update bet_legs set home_team = trim(leg->>'home_team'), away_team = trim(leg->>'away_team'),
        market = nullif(trim(leg->>'market'), ''), selection = trim(leg->>'selection'),
        odds = (leg->>'odds')::numeric, position = i
      where id = lid and status = 'pending';
    end if;
    keep := keep || lid;
  end loop;
  if exists (select 1 from bet_legs where slip_id = p_slip and status <> 'pending' and not (id = any(keep))) then
    raise exception 'A match with a result cannot be removed';
  end if;
  delete from bet_legs where slip_id = p_slip and not (id = any(keep));
end $$;

create or replace function public.create_bet_slip_with_legs(p_platform text, p_stake numeric, p_total_odds numeric, p_legs jsonb default '[]'::jsonb, p_notes text default null)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); ref text; sid uuid;
begin
  if u is null then raise exception 'Authentication required'; end if;
  ref := next_slip_reference(u);
  -- Reuses the existing RPC: balance check, risk limits, ledger and audit.
  sid := create_bet_slip(ref, p_platform, p_stake, p_total_odds, p_notes);
  perform save_slip_legs(u, sid, p_legs);
  return ref;
end $$;

create or replace function public.update_bet_slip(p_slip_id uuid, p_platform text, p_total_odds numeric, p_legs jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); s bet_slips%rowtype;
begin
  if u is null then raise exception 'Authentication required'; end if;
  select * into s from bet_slips where id = p_slip_id and user_id = u for update;
  if not found then raise exception 'Slip not found'; end if;
  if s.status <> 'pending' then raise exception 'Slip already settled'; end if;
  if coalesce(trim(p_platform), '') = '' or coalesce(p_total_odds, 0) <= 0 then raise exception 'Invalid slip details'; end if;
  perform save_slip_legs(u, s.id, p_legs);
  -- An edit never settles a slip by itself.
  if exists (select 1 from bet_legs where slip_id = s.id)
     and not exists (select 1 from bet_legs where slip_id = s.id and status = 'pending') then
    raise exception 'Keep at least one pending match';
  end if;
  update bet_slips set platform = trim(p_platform), total_odds = p_total_odds where id = s.id;
  perform write_audit(u, 'bet_slip', s.id, 'update',
    jsonb_build_object('platform', s.platform, 'total_odds', s.total_odds),
    jsonb_build_object('platform', p_platform, 'total_odds', p_total_odds, 'legs', p_legs));
end $$;

create or replace function public.set_leg_status(p_leg_id uuid, p_status text)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); s bet_slips%rowtype; l bet_legs%rowtype; sid uuid; n_pending integer; n_lost integer; n_won integer; void_odds numeric := 1; r record;
begin
  if u is null then raise exception 'Authentication required'; end if;
  if p_status not in ('pending', 'won', 'lost', 'void') then raise exception 'Invalid match status'; end if;
  select slip_id into sid from bet_legs where id = p_leg_id and user_id = u;
  if not found then raise exception 'Match not found'; end if;
  select * into s from bet_slips where id = sid and user_id = u for update;
  select * into l from bet_legs where id = p_leg_id;
  -- After settlement, money is final: only fill in results that are still pending.
  if s.status <> 'pending' and l.status <> 'pending' then raise exception 'Result is locked because the slip is settled'; end if;
  update bet_legs set status = p_status where id = p_leg_id;
  perform write_audit(u, 'bet_leg', l.id, 'status', jsonb_build_object('status', l.status), jsonb_build_object('status', p_status));
  if s.status <> 'pending' then return s.status; end if;

  select count(*) filter (where status = 'pending'), count(*) filter (where status = 'lost'), count(*) filter (where status = 'won')
    into n_pending, n_lost, n_won from bet_legs where slip_id = s.id;
  if n_lost > 0 then
    perform settle_bet_slip(s.id, 'lost', 0); return 'lost';
  elsif n_pending > 0 then
    return 'pending';
  elsif n_won = 0 then
    perform settle_bet_slip(s.id, 'void', 0); return 'void';
  end if;
  -- A void match counts as odds 1.
  for r in select odds from bet_legs where slip_id = s.id and status in ('void', 'push') loop
    void_odds := void_odds * r.odds;
  end loop;
  perform settle_bet_slip(s.id, 'won', round(s.stake * s.total_odds / void_odds, 2));
  return 'won';
end $$;

revoke all on function public.next_slip_reference(uuid) from public, anon, authenticated;
revoke all on function public.save_slip_legs(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.create_bet_slip_with_legs(text, numeric, numeric, jsonb, text) from public, anon;
revoke all on function public.update_bet_slip(uuid, text, numeric, jsonb) from public, anon;
revoke all on function public.set_leg_status(uuid, text) from public, anon;
grant execute on function public.create_bet_slip_with_legs(text, numeric, numeric, jsonb, text) to authenticated;
grant execute on function public.update_bet_slip(uuid, text, numeric, jsonb) to authenticated;
grant execute on function public.set_leg_status(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
