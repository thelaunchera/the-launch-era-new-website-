alter table public.shop_size_prices drop constraint if exists shop_size_prices_size_check;
alter table public.shop_size_prices add constraint shop_size_prices_size_check check (size = any (array[1,3,5,10,20,50]));
insert into public.shop_size_prices(size,price_cents,sale_enabled)
values (1,89,true),(3,249,true),(5,399,true),(10,749,true),(20,1399,true),(50,2999,true)
on conflict (size) do update set price_cents=excluded.price_cents,sale_enabled=excluded.sale_enabled;
