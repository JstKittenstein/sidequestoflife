-- Jalankan sekali di Supabase SQL Editor.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='accounts' and column_name='modal') then
    alter table public.accounts add column modal numeric(20,2) not null default 0 check (modal >= 0);
    -- Modal awal = total deposit - total penarikan, maksimal sebesar saldo + stake menunggu.
    update public.accounts a set modal = greatest(0, least(
      a.balance + coalesce((select sum(stake) from public.bet_slips s where s.user_id=a.user_id and s.status='pending'),0),
      coalesce((select sum(case type when 'deposit' then amount when 'withdrawal' then -amount else 0 end) from public.transactions t where t.account_id=a.id),0)
    )) where a.account_type='betting';
  end if;
end $$;

create or replace function public.record_finance_transaction(p_type text,p_amount numeric,p_account_id uuid,p_description text default null,p_category text default 'Umum') returns uuid
language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); tx uuid; bal numeric; mdl numeric; pend numeric;
begin
  if u is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Amount must be positive'; end if;
  if p_type not in ('deposit','withdrawal','internal_transfer') then raise exception 'Unsupported finance transaction type'; end if;
  select balance,modal into bal,mdl from accounts where id=p_account_id and user_id=u and account_type='betting' for update;
  if not found then raise exception 'Account not found'; end if;
  if p_type='withdrawal' and bal<p_amount then raise exception 'Insufficient betting wallet balance'; end if;
  select coalesce(sum(stake),0) into pend from bet_slips where user_id=u and status='pending';
  if p_type='internal_transfer' and p_amount>bal+pend-mdl then raise exception 'Keuntungan tidak cukup'; end if;
  insert into transactions(user_id,account_id,type,amount,description,category) values(u,p_account_id,p_type,p_amount,p_description,p_category) returning id into tx;
  if p_type='deposit' then
    update accounts set balance=balance+p_amount,modal=modal+p_amount where id=p_account_id;
    insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,p_account_id,'Betting Wallet','debit',p_amount),(tx,u,null,'External','credit',p_amount);
  elsif p_type='internal_transfer' then
    update accounts set modal=modal+p_amount where id=p_account_id;
  else
    update accounts set balance=balance-p_amount,modal=least(modal,balance-p_amount+pend) where id=p_account_id;
    insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'External','debit',p_amount),(tx,u,p_account_id,'Betting Wallet','credit',p_amount);
  end if;
  perform write_audit(u,'transaction',tx,'insert',null,jsonb_build_object('type',p_type,'amount',p_amount,'description',p_description));
  return tx;
end $$;
