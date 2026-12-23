alter table public.kbr_operating_expenses add column food_weekly numeric not null default 1000 check (food_weekly between 0 and 100000000);
CREATE OR REPLACE FUNCTION public.kbr_save_net_expenses_v2(p_electricity numeric, p_other numeric, p_food_weekly numeric, p_machines jsonb, p_confirmed boolean, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e public.kbr_operating_expenses;a jsonb;names text[]='{}';
begin
 if public.kbr_role() is distinct from 'owner' then raise exception 'Owner access required';end if;
 if p_electricity is null or p_other is null or p_food_weekly is null or p_electricity::text in ('NaN','Infinity','-Infinity') or p_other::text in ('NaN','Infinity','-Infinity') or p_food_weekly::text in ('NaN','Infinity','-Infinity') or p_electricity not between 0 and 100000000 or p_other not between 0 and 100000000 or p_food_weekly not between 0 and 100000000 or jsonb_typeof(p_machines) is distinct from 'array' or jsonb_array_length(p_machines)>100 or p_confirmed is null then raise exception 'Enter valid expense settings';end if;
 for a in select value from jsonb_array_elements(p_machines) loop
  if coalesce(length(trim(a->>'name')),0) not between 1 and 100 or a->>'name'=any(names) or (a->>'price')::numeric is null or (a->>'residual')::numeric is null or (a->>'months')::numeric is null or (a->>'price')::numeric not between 0 and 100000000 or (a->>'residual')::numeric not between 0 and (a->>'price')::numeric or (a->>'months')::numeric not between 1 and 1200 or (a->>'months')::numeric<>floor((a->>'months')::numeric) or (a->>'start')::date is null then raise exception 'Machine needs a unique name, valid price/resale value, start date and whole useful-life months';end if;
  names=array_append(names,a->>'name');
 end loop;
 select * into e from public.kbr_operating_expenses where id=1 for update;
 if e.revision is distinct from p_revision then return jsonb_build_object('conflict',true);end if;
 update public.kbr_operating_expenses set electricity_monthly=p_electricity,other_monthly=p_other,food_weekly=p_food_weekly,machines=p_machines,depreciation_confirmed=p_confirmed,revision=revision+1 where id=1 returning * into e;
 return to_jsonb(e);
end $function$
;
revoke all on function public.kbr_save_net_expenses_v2(numeric,numeric,numeric,jsonb,boolean,bigint) from public,anon;
grant execute on function public.kbr_save_net_expenses_v2(numeric,numeric,numeric,jsonb,boolean,bigint) to authenticated,service_role;