-- sidequestoflife — Supabase setup (PostgreSQL)
-- Run once on a NEW Supabase project using SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'IDR' check (currency = 'IDR'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, account_type text not null check (account_type in ('personal','betting')),
  balance numeric(20,2) not null default 0 check (balance >= 0), is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(user_id, account_type), unique(id,user_id)
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id), type text not null check (type in ('income','expense','deposit','withdrawal','stake','payout','cashout','adjustment','internal_transfer')),
  amount numeric(20,2) not null check (amount > 0), category text, description text,
  reference_type text, reference_id uuid, idempotency_key text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(user_id,idempotency_key)
);
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(), transaction_id uuid not null references public.transactions(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade, account_id uuid references public.accounts(id),
  account_label text not null, direction text not null check(direction in ('debit','credit')),
  amount numeric(20,2) not null check(amount > 0), created_at timestamptz not null default now()
);
create table if not exists public.bet_slips (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null, platform text not null, created_at timestamptz not null default now(),
  stake numeric(20,2) not null check(stake > 0), total_odds numeric(14,6) not null check(total_odds > 0),
  potential_payout numeric(20,2) generated always as (round(stake * total_odds, 2)) stored,
  actual_payout numeric(20,2), net_result numeric(20,2), status text not null default 'pending' check(status in ('pending','won','lost','void','cashout','partial_cashout')),
  notes text, settled_at timestamptz, settlement_transaction_id uuid references public.transactions(id),
  unique(user_id,reference), check(actual_payout is null or actual_payout >= 0)
);
create table if not exists public.bet_legs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  slip_id uuid not null references public.bet_slips(id) on delete cascade, home_team text not null, away_team text not null,
  match_date timestamptz, market text, selection text, odds numeric(14,6) check(odds is null or odds > 0),
  result text, status text not null default 'pending' check(status in ('pending','won','lost','void','push')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.risk_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_loss_limit numeric(20,2) check(daily_loss_limit is null or daily_loss_limit >= 0),
  weekly_loss_limit numeric(20,2) check(weekly_loss_limit is null or weekly_loss_limit >= 0),
  monthly_loss_limit numeric(20,2) check(monthly_loss_limit is null or monthly_loss_limit >= 0),
  maximum_stake numeric(20,2) check(maximum_stake is null or maximum_stake >= 0),
  maximum_pending_exposure numeric(20,2) check(maximum_pending_exposure is null or maximum_pending_exposure >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.import_jobs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check(source_type in ('csv','xlsx','ocr')), file_name text, status text not null default 'uploaded' check(status in ('uploaded','parsed','validated','confirmed','failed')),
  row_count integer not null default 0, error_report jsonb not null default '[]'::jsonb, preview_data jsonb, fingerprint text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  slip_id uuid references public.bet_slips(id) on delete cascade, storage_path text not null unique,
  file_name text not null, mime_type text not null, file_size bigint not null check(file_size > 0 and file_size <= 10485760),
  created_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null, entity_id uuid, action text not null, old_data jsonb, new_data jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.balance_snapshots (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade, balance numeric(20,2) not null,
  captured_at timestamptz not null default now()
);

create index if not exists transactions_user_created_idx on public.transactions(user_id,created_at desc);
create index if not exists ledger_transaction_idx on public.ledger_entries(transaction_id);
create index if not exists slips_user_created_idx on public.bet_slips(user_id,created_at desc);
create index if not exists slips_user_status_idx on public.bet_slips(user_id,status);
create index if not exists legs_slip_idx on public.bet_legs(slip_id);
create index if not exists audit_user_created_idx on public.audit_logs(user_id,created_at desc);
create index if not exists imports_user_created_idx on public.import_jobs(user_id,created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
do $$ declare t text; begin foreach t in array array['profiles','accounts','transactions','bet_legs','risk_limits','import_jobs'] loop execute format('drop trigger if exists set_updated_at on public.%I',t); execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t); end loop; end $$;

create or replace function public.bootstrap_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'name',split_part(new.email,'@',1))) on conflict(id) do nothing;
  insert into public.accounts(user_id,name,account_type,balance) values(new.id,'Personal Wallet','personal',0), (new.id,'Betting Wallet','betting',0) on conflict(user_id,account_type) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_sidequestoflife on auth.users;
create trigger on_auth_user_created_sidequestoflife after insert on auth.users for each row execute function public.bootstrap_user();

-- Every transaction must balance. The deferred trigger permits inserting the transaction and its two ledger lines atomically.
create or replace function public.assert_ledger_balanced() returns trigger language plpgsql as $$
declare tid uuid; deb numeric(20,2); cred numeric(20,2);
begin tid=coalesce(new.transaction_id,old.transaction_id); select coalesce(sum(amount) filter(where direction='debit'),0),coalesce(sum(amount) filter(where direction='credit'),0) into deb,cred from public.ledger_entries where transaction_id=tid;
 if deb<>cred or deb=0 then raise exception 'Ledger transaction % is not balanced (debit %, credit %)',tid,deb,cred; end if; return null; end $$;
drop trigger if exists ledger_balance_check on public.ledger_entries;
create constraint trigger ledger_balance_check after insert or update or delete on public.ledger_entries deferrable initially deferred for each row execute function public.assert_ledger_balanced();

create or replace function public.write_audit(p_user uuid,p_entity text,p_id uuid,p_action text,p_old jsonb,p_new jsonb) returns void language sql security definer set search_path=public as $$ insert into public.audit_logs(user_id,entity_type,entity_id,action,old_data,new_data) values(p_user,p_entity,p_id,p_action,p_old,p_new); $$;

create or replace function public.record_finance_transaction(p_type text,p_amount numeric,p_account_id uuid,p_description text default null,p_category text default 'Umum') returns uuid
language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); personal uuid; betting uuid; tx uuid; atype text; oldbal numeric;
begin
 if u is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Amount must be positive'; end if;
 select id into personal from accounts where user_id=u and account_type='personal'; select id into betting from accounts where user_id=u and account_type='betting';
 select account_type,balance into atype,oldbal from accounts where id=p_account_id and user_id=u for update;
 if not found then raise exception 'Account not found'; end if;
 if p_type not in ('income','expense','deposit','withdrawal','adjustment') then raise exception 'Unsupported finance transaction type'; end if;
 if p_type='deposit' and (p_account_id<>personal or (select balance from accounts where id=personal)<p_amount) then raise exception 'Insufficient personal wallet balance'; end if;
 if p_type='withdrawal' and (p_account_id<>betting or (select balance from accounts where id=betting)<p_amount) then raise exception 'Insufficient betting wallet balance'; end if;
 if p_type='expense' and oldbal<p_amount then raise exception 'Insufficient account balance'; end if;
 if p_type='adjustment' then raise exception 'Use the dedicated audited adjustment function'; end if;
 insert into transactions(user_id,account_id,type,amount,description,category) values(u,p_account_id,p_type,p_amount,p_description,p_category) returning id into tx;
 if p_type='income' then update accounts set balance=balance+p_amount where id=p_account_id; insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,p_account_id,'Wallet','debit',p_amount),(tx,u,null,'External income','credit',p_amount);
 elsif p_type='expense' then update accounts set balance=balance-p_amount where id=p_account_id; insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'Expense','debit',p_amount),(tx,u,p_account_id,'Wallet','credit',p_amount);
 elsif p_type='deposit' then update accounts set balance=balance-p_amount where id=personal; update accounts set balance=balance+p_amount where id=betting; insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,betting,'Betting Wallet','debit',p_amount),(tx,u,personal,'Personal Wallet','credit',p_amount);
 else update accounts set balance=balance-p_amount where id=betting; update accounts set balance=balance+p_amount where id=personal; insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,personal,'Personal Wallet','debit',p_amount),(tx,u,betting,'Betting Wallet','credit',p_amount); end if;
 perform write_audit(u,'transaction',tx,'insert',null,jsonb_build_object('type',p_type,'amount',p_amount,'description',p_description)); return tx;
end $$;

create or replace function public.adjust_wallet(p_account_id uuid,p_new_balance numeric,p_reason text) returns uuid language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); old numeric; delta numeric; tx uuid; begin
 if u is null then raise exception 'Authentication required'; end if; if p_new_balance<0 or p_reason is null or length(trim(p_reason))<3 then raise exception 'Valid balance and reason required'; end if;
 select balance into old from accounts where id=p_account_id and user_id=u for update; if not found then raise exception 'Account not found'; end if; delta=p_new_balance-old; if delta=0 then raise exception 'No balance change'; end if;
 insert into transactions(user_id,account_id,type,amount,description,category) values(u,p_account_id,'adjustment',abs(delta),p_reason,'Adjustment') returning id into tx;
 update accounts set balance=p_new_balance where id=p_account_id;
 if delta>0 then insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,p_account_id,'Wallet','debit',delta),(tx,u,null,'Balance adjustment','credit',delta);
 else insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'Balance adjustment','debit',abs(delta)),(tx,u,p_account_id,'Wallet','credit',abs(delta)); end if;
 perform write_audit(u,'account',p_account_id,'balance_adjustment',jsonb_build_object('balance',old),jsonb_build_object('balance',p_new_balance,'reason',p_reason)); return tx; end $$;

create or replace function public.create_bet_slip(p_reference text,p_platform text,p_stake numeric,p_total_odds numeric,p_notes text default null) returns uuid language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); bet uuid; personal uuid; tx uuid; sid uuid; bal numeric; pending numeric; maxstake numeric; maxpending numeric;
begin
 if u is null then raise exception 'Authentication required'; end if; if p_stake<=0 or p_total_odds<=0 or trim(p_reference)='' or trim(p_platform)='' then raise exception 'Invalid slip details'; end if;
 select id,balance into bet,bal from accounts where user_id=u and account_type='betting' for update; select id into personal from accounts where user_id=u and account_type='personal';
 if bal<p_stake then raise exception 'Insufficient Betting Wallet balance'; end if;
 select coalesce(sum(stake),0) into pending from bet_slips where user_id=u and status='pending'; select maximum_stake,maximum_pending_exposure into maxstake,maxpending from risk_limits where user_id=u;
 if maxstake is not null and p_stake>maxstake then raise exception 'Maximum stake limit reached'; end if;
 if maxpending is not null and pending+p_stake>maxpending then raise exception 'Maximum pending exposure reached'; end if;
 insert into bet_slips(user_id,reference,platform,stake,total_odds,notes) values(u,p_reference,p_platform,p_stake,p_total_odds,p_notes) returning id into sid;
 insert into transactions(user_id,account_id,type,amount,description,reference_type,reference_id) values(u,bet,'stake',p_stake,'Stake slip '||p_reference,'bet_slip',sid) returning id into tx;
 update accounts set balance=balance-p_stake where id=bet;
 insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'Pending exposure','debit',p_stake),(tx,u,bet,'Betting Wallet','credit',p_stake);
 perform write_audit(u,'bet_slip',sid,'create',null,jsonb_build_object('reference',p_reference,'stake',p_stake)); return sid;
end $$;

create or replace function public.settle_bet_slip(p_slip_id uuid,p_status text,p_actual_payout numeric) returns uuid language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); s bet_slips%rowtype; bet uuid; tx uuid; profit numeric;
begin
 if u is null then raise exception 'Authentication required'; end if;
 if p_status not in ('won','lost','void','cashout','partial_cashout') or p_actual_payout<0 then raise exception 'Invalid settlement'; end if;
 select * into s from bet_slips where id=p_slip_id and user_id=u for update; if not found then raise exception 'Slip not found'; end if; if s.status<>'pending' or s.settled_at is not null then raise exception 'Slip already settled'; end if;
 select id into bet from accounts where user_id=u and account_type='betting' for update;
 if p_status='lost' and p_actual_payout<>0 then raise exception 'Lost slip payout must be zero'; end if;
 if p_status='void' and p_actual_payout<>0 then raise exception 'Void returns stake automatically; payout must be zero'; end if;
 if p_status='won' and p_actual_payout<=0 then raise exception 'Won slip requires payout'; end if;
 if p_status='void' then p_actual_payout=s.stake; end if;
 profit=p_actual_payout-s.stake;
 insert into transactions(user_id,account_id,type,amount,description,reference_type,reference_id) values(u,bet,case when p_status in ('cashout','partial_cashout') then 'cashout' else 'payout' end,greatest(p_actual_payout,s.stake),'Settlement '||s.reference,'bet_slip',s.id) returning id into tx;
 if p_actual_payout>0 then update accounts set balance=balance+p_actual_payout where id=bet; insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,bet,'Betting Wallet','debit',p_actual_payout),(tx,u,null,'Settlement proceeds','credit',p_actual_payout); else
   -- Zero payout still needs a balanced transaction: recognize the stake loss against betting wallet's loss counterpart.
   update transactions set amount=s.stake where id=tx;
   insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'Betting loss','debit',s.stake),(tx,u,null,'Pending exposure release','credit',s.stake);
 end if;
 update bet_slips set status=p_status,actual_payout=p_actual_payout,net_result=profit,settled_at=now(),settlement_transaction_id=tx where id=s.id;
 perform write_audit(u,'bet_slip',s.id,'settle',jsonb_build_object('status',s.status),jsonb_build_object('status',p_status,'actual_payout',p_actual_payout,'net_result',profit)); return tx;
end $$;

-- RLS and policies: all user-owned rows are isolated to auth.uid().
do $$ declare t text; begin foreach t in array array['accounts','transactions','ledger_entries','bet_slips','bet_legs','risk_limits','import_jobs','attachments','audit_logs','balance_snapshots'] loop execute format('alter table public.%I enable row level security',t); execute format('drop policy if exists own_rows on public.%I',t); execute format('create policy own_rows on public.%I for all using (user_id=auth.uid()) with check (user_id=auth.uid())',t); end loop; end $$;
-- Profiles use id rather than user_id.
alter table public.profiles enable row level security;
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for all using (id=auth.uid()) with check (id=auth.uid());

-- Financial source-of-truth tables are read-only to the browser. Writes must use audited SECURITY DEFINER RPCs.
do $$ declare t text; begin foreach t in array array['accounts','transactions','ledger_entries','bet_slips','audit_logs','balance_snapshots'] loop execute format('drop policy if exists own_rows on public.%I',t); execute format('create policy own_rows on public.%I for select using (user_id=auth.uid())',t); end loop; end $$;

-- Private screenshot bucket (10 MB limit); objects are readable only by their owner folder.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('bet-slip-screenshots','bet-slip-screenshots',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
drop policy if exists "Owner can manage own slip screenshots" on storage.objects;
create policy "Owner can manage own slip screenshots" on storage.objects for all to authenticated using(bucket_id='bet-slip-screenshots' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='bet-slip-screenshots' and (storage.foldername(name))[1]=auth.uid()::text);

-- Restrict RPC execution to authenticated users; no service-role key is used in browser.
revoke all on function public.record_finance_transaction(text,numeric,uuid,text,text) from public, anon;
grant execute on function public.record_finance_transaction(text,numeric,uuid,text,text) to authenticated;
revoke all on function public.adjust_wallet(uuid,numeric,text) from public, anon;
grant execute on function public.adjust_wallet(uuid,numeric,text) to authenticated;
revoke all on function public.create_bet_slip(text,text,numeric,numeric,text) from public, anon;
grant execute on function public.create_bet_slip(text,text,numeric,numeric,text) to authenticated;
revoke all on function public.settle_bet_slip(uuid,text,numeric) from public, anon;
grant execute on function public.settle_bet_slip(uuid,text,numeric) to authenticated;

revoke all on function public.write_audit(uuid,text,uuid,text,jsonb,jsonb) from public, anon, authenticated;

-- Snapshot helper; call on a schedule if historical charts are required.
create or replace function public.capture_balance_snapshots() returns void language sql security definer set search_path=public as $$ insert into public.balance_snapshots(user_id,account_id,balance) select user_id,id,balance from public.accounts where is_active=true; $$;

revoke all on function public.capture_balance_snapshots() from public, anon, authenticated;
