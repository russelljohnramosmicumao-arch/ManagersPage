create table public.kbr_shopping_checklist (
 id text primary key check(length(id) between 1 and 80),
 name text not null check(length(trim(name)) between 1 and 150),
 supplier text not null default '' check(length(supplier)<=200),
 url text not null default '' check(length(url)<=1000 and (url='' or url ~* '^https://([a-z0-9-]+\.)?tiktok\.com/[^[:space:]]+$')),
 link_note text not null default '' check(length(link_note)<=300),
 current_price numeric check(current_price between 0 and 100000000),
 current_basis text not null default '' check(length(current_basis)<=200),
 current_shipping numeric check(current_shipping between 0 and 100000000),
 current_price_date date,
 previous_price numeric check(previous_price between 0 and 100000000),
 previous_basis text not null default '' check(length(previous_basis)<=200),
 previous_shipping numeric check(previous_shipping between 0 and 100000000),
 previous_price_date date,
 suggested_qty text not null default '' check(length(suggested_qty)<=200),
 notes text not null default '' check(length(notes)<=500),
 ordered boolean not null default false,
 revision bigint not null default 1,
 updated_at timestamptz not null default now()
);
alter table public.kbr_shopping_checklist enable row level security;
revoke all on table public.kbr_shopping_checklist from public,anon,authenticated;
insert into public.kbr_shopping_checklist(id,name,supplier,url,link_note,previous_price,previous_basis,previous_price_date,suggested_qty,notes) values
('siomai','Siomai','','','',150,'60 pcs · reference cost, not confirmed last purchase',null,'1 pack × 60 pcs','System stock 0 pcs; last count Dec 23, 15:41 PHT; verify physical count. Reference shipping ₱0.'),
('blueberry-jam','Blueberry Jam','TikTok Shop','','',400,'2500 ml · reference cost, not confirmed last purchase',null,'1 × 2500 ml if physical stock near threshold','System stock 509 ml, threshold 500 ml; last count Dec 21, 16:25 PHT.'),
('choco-syrup','Choco Syrup','EasyBrand Supplier','','',445,'2500 ml · reference cost, not confirmed last purchase',null,'1 × 2500 ml if required','System stock 681 ml, threshold 500 ml; last count Dec 21, 16:27 PHT.'),
('milk-essence','Milk Essence','EasyBrand Supplier','','',245,'1 kg · actual received order','2026-10-18','1 × 1 kg minimum','System stock 2616 g, threshold 3000 g; last count Dec 21, 16:24 PHT; 5 kg received Oct 20.'),
('chuckie-big','Chuckie Big','Grocery','','',40,'1 pc · reference cost, not confirmed last purchase',null,'2 pcs minimum','System stock 0, threshold 2 pcs; last count Dec 21, 06:56 PHT.'),
('pearl','Bobba Pearl','InJoy Supplier','','',110,'1 kg · reference cost, not confirmed last purchase',null,'Optional 1 × 1 kg if count confirms need','System stock 1000 g, threshold 500 g; last count Dec 21, 16:13 PHT.'),
('alcohol','Alcohol','Grocery','','',60,'1 bottle · reference cost, not confirmed last purchase',null,'1 bottle','System stock 0, threshold 1 bottle; last count Dec 14, 17:54 PHT (stale), recheck.'),
('sugar','Sugar','','','',null,'',null,'','Exact inventory item not confirmed; do not substitute syrup.'),
('biscoff','Biscoff Smooth Spread · R&D','KSCC Packaging Supplies','https://vt.tiktok.com/ZS9avuRfmLHJA-TkTeN/','Owner-shared fallback; listing not independently verified',null,'',null,'1 small jar (prefer 200 g if available)','Owner reported ₱525/400 g, advertised free shipping; unverified, expensive fallback.');
update public.kbr_shopping_checklist set previous_shipping=0 where id='siomai';
create function public.kbr_shopping_list_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.kbr_management_access(),false) then raise exception 'Management access required'; end if;
 return coalesce((select jsonb_agg(to_jsonb(s) order by ordered, name) from public.kbr_shopping_checklist s),'[]'::jsonb);
end $$;
create function public.kbr_save_shopping_item(p_item jsonb,p_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.kbr_shopping_checklist; v public.kbr_shopping_checklist; k text:=p_item->>'id'; 
begin
 if not coalesce(public.kbr_management_access(),false) then raise exception 'Management access required'; end if;
 if k is null or trim(k)='' then raise exception 'Item ID is required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('shopping:'||k,0));
 select * into old from public.kbr_shopping_checklist where id=k for update;
 if found and old.revision is distinct from p_revision or not found and p_revision is not null then return jsonb_build_object('conflict',true); end if;
 insert into public.kbr_shopping_checklist(id,name,supplier,url,link_note,current_price,current_basis,current_shipping,current_price_date,previous_price,previous_basis,previous_shipping,previous_price_date,suggested_qty,notes,ordered)
 values(k,trim(p_item->>'name'),coalesce(trim(p_item->>'supplier'),''),coalesce(trim(p_item->>'url'),''),coalesce(trim(p_item->>'link_note'),''),(p_item->>'current_price')::numeric,coalesce(trim(p_item->>'current_basis'),''),(p_item->>'current_shipping')::numeric,(p_item->>'current_price_date')::date,(p_item->>'previous_price')::numeric,coalesce(trim(p_item->>'previous_basis'),''),(p_item->>'previous_shipping')::numeric,(p_item->>'previous_price_date')::date,coalesce(trim(p_item->>'suggested_qty'),''),coalesce(trim(p_item->>'notes'),''),coalesce((p_item->>'ordered')::boolean,false))
 on conflict(id) do update set name=excluded.name,supplier=excluded.supplier,url=excluded.url,link_note=excluded.link_note,current_price=excluded.current_price,current_basis=excluded.current_basis,current_shipping=excluded.current_shipping,current_price_date=excluded.current_price_date,previous_price=excluded.previous_price,previous_basis=excluded.previous_basis,previous_shipping=excluded.previous_shipping,previous_price_date=excluded.previous_price_date,suggested_qty=excluded.suggested_qty,notes=excluded.notes,ordered=excluded.ordered,revision=kbr_shopping_checklist.revision+1,updated_at=now()
 returning * into v;
 return to_jsonb(v);
end $$;
revoke all on function public.kbr_shopping_list_snapshot() from public,anon;
revoke all on function public.kbr_save_shopping_item(jsonb,bigint) from public,anon;
grant execute on function public.kbr_shopping_list_snapshot() to authenticated,service_role;
grant execute on function public.kbr_save_shopping_item(jsonb,bigint) to authenticated,service_role;
