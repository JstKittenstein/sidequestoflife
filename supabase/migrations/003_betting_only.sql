-- Deposit & penarikan langsung ke/dari betting wallet. Data lama tidak dihapus.
create or replace function public.record_finance_transaction(p_type text,p_amount numeric,p_account_id uuid,p_description text default null,p_category text default 'Umum') returns uuid
language plpgsql security definer set search_path=public as $$
declare u uuid=auth.uid(); tx uuid; bal numeric;
begin
  if u is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Amount must be positive'; end if;
  if p_type not in ('deposit','withdrawal') then raise exception 'Unsupported finance transaction type'; end if;
  select balance into bal from accounts where id=p_account_id and user_id=u and account_type='betting' for update;
  if not found then raise exception 'Account not found'; end if;
  if p_type='withdrawal' and bal<p_amount then raise exception 'Insufficient betting wallet balance'; end if;
  insert into transactions(user_id,account_id,type,amount,description,category) values(u,p_account_id,p_type,p_amount,p_description,p_category) returning id into tx;
  if p_type='deposit' then
    update accounts set balance=balance+p_amount where id=p_account_id;
    insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,p_account_id,'Betting Wallet','debit',p_amount),(tx,u,null,'External','credit',p_amount);
  else
    update accounts set balance=balance-p_amount where id=p_account_id;
    insert into ledger_entries(transaction_id,user_id,account_id,account_label,direction,amount) values(tx,u,null,'External','debit',p_amount),(tx,u,p_account_id,'Betting Wallet','credit',p_amount);
  end if;
  perform write_audit(u,'transaction',tx,'insert',null,jsonb_build_object('type',p_type,'amount',p_amount,'description',p_description));
  return tx;
end $$;
