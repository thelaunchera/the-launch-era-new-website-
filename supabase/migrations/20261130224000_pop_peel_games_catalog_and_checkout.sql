create table if not exists public.shop_order_games (
  order_id uuid not null references public.orders(id) on delete cascade,
  game_slug text not null check (game_slug ~ '^[a-z0-9][a-z0-9_-]{0,100}$'),
  game_title text not null,
  price_cents integer not null check (price_cents >= 50 and price_cents <= 999999),
  created_at timestamptz not null default now(),
  primary key (order_id, game_slug)
);
alter table public.shop_order_games enable row level security;
revoke all on public.shop_order_games from anon, authenticated;
grant all on public.shop_order_games to service_role;

insert into public.studio_settings(key,value) values (
  'pop_peel_games_catalog',
  jsonb_build_object(
    'version',1,'currency','USD','sales_locked',true,'access_ready',false,'checkout_enabled',false,
    'products',jsonb_build_array(
      jsonb_build_object('id','missing-christmas-star','sku','game-missing-christmas-star','name_en','The Missing Christmas Star','name_es','La Estrella de Navidad Perdida','description_en','A cozy illustrated Christmas escape room with four puzzles, clues and a secret final code.','description_es','Un escape room navideño ilustrado con cuatro acertijos, pistas y un código secreto final.','price_cents',299,'published',true,'sale_enabled',false,'cover','/games/missing-christmas-star/assets/cover.webp','access_mode','protected_pending'),
      jsonb_build_object('id','great-christmas-game','sku','game-great-christmas-game','name_en','The Great Christmas Game','name_es','El Gran Juego de Navidad','description_en','A festive digital family board game with dice, turns, surprises and Christmas questions.','description_es','Un tablero digital familiar con dados, turnos, sorpresas y preguntas navideñas.','price_cents',299,'published',true,'sale_enabled',false,'cover','/games/navidad/index.html','access_mode','protected_pending')
    )
  )
) on conflict (key) do nothing;

create or replace function public.shop_prepare_mixed_checkout(
  p_request uuid,
  p_singles text[],
  p_packs text[],
  p_cards jsonb,
  p_planners text[],
  p_expected_total integer,
  p_games text[]
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  cfg jsonb;
  game jsonb;
  sku text;
  game_total integer := 0;
  base jsonb;
  oid uuid;
  total integer;
  lines jsonb := '[]'::jsonb;
  game_lines jsonb := '[]'::jsonb;
  has_other boolean;
  games text[] := coalesce(p_games, array[]::text[]);
begin
  if cardinality(games) = 0 then
    return public.shop_prepare_mixed_checkout(
      p_request, p_singles, p_packs, p_cards, p_planners, p_expected_total
    );
  end if;

  if p_request is null or p_expected_total is null
     or p_expected_total < 50 or p_expected_total > 99999999
     or cardinality(games) > 10
     or (select count(distinct x) from unnest(games) x) <> cardinality(games)
     or exists (select 1 from unnest(games) x where x is null or x !~ '^game-[a-z0-9][a-z0-9_-]{0,100}$')
  then
    raise exception 'Invalid game selection';
  end if;

  select value into cfg
  from public.studio_settings
  where key = 'pop_peel_games_catalog'
  for share;

  if cfg is null or cfg->>'access_ready' is distinct from 'true'
     or cfg->>'sales_locked' is distinct from 'false'
     or cfg->>'checkout_enabled' is distinct from 'true'
  then
    raise exception 'Game checkout is not enabled';
  end if;

  foreach sku in array games loop
    select value into game
    from jsonb_array_elements(coalesce(cfg->'products', '[]'::jsonb))
    where value->>'sku' = sku;

    if game is null
       or game->>'published' is distinct from 'true'
       or game->>'sale_enabled' is distinct from 'true'
       or game->>'access_mode' is distinct from 'protected'
       or coalesce(game->>'name_en', '') = ''
       or coalesce(game->>'price_cents', '') !~ '^[0-9]+$'
       or (game->>'price_cents')::integer < 50
       or (game->>'price_cents')::integer > 999999
    then
      raise exception 'Game unavailable';
    end if;

    game_total := game_total + (game->>'price_cents')::integer;
    game_lines := game_lines || jsonb_build_array(
      jsonb_build_object('name', game->>'name_en', 'amount', (game->>'price_cents')::integer)
    );
  end loop;

  if game_total > p_expected_total then
    raise exception 'Game price changed; review bag';
  end if;

  has_other :=
    coalesce(cardinality(p_singles), 0) > 0
    or coalesce(cardinality(p_packs), 0) > 0
    or coalesce(cardinality(p_planners), 0) > 0
    or jsonb_array_length(coalesce(p_cards, '[]'::jsonb)) > 0;

  if has_other then
    base := public.shop_prepare_mixed_checkout(
      p_request, p_singles, p_packs, p_cards, p_planners, p_expected_total - game_total
    );
    oid := (base->>'order_id')::uuid;
    total := (base->>'total')::integer + game_total;
    lines := coalesce(base->'lines', '[]'::jsonb) || game_lines;

    if total <> p_expected_total then
      raise exception 'Price changed; review bag';
    end if;

    update public.orders set total_cents = total where id = oid;
    update public.shop_checkout_attempts set expected_total_cents = total where order_id = oid;
  else
    perform pg_advisory_xact_lock(hashtextextended(p_request::text, 0));
    if exists (
      select 1 from public.shop_checkout_attempts
      where checkout_request_id = p_request
    ) then
      raise exception 'Request already used';
    end if;

    total := game_total;
    lines := game_lines;
    if total <> p_expected_total then
      raise exception 'Price changed; review bag';
    end if;

    insert into public.orders(total_cents, currency, status)
    values (total, 'USD', 'pending')
    returning id into oid;

    insert into public.shop_checkout_attempts(order_id, checkout_request_id, expected_total_cents)
    values (oid, p_request, total);
  end if;

  foreach sku in array games loop
    select value into game
    from jsonb_array_elements(coalesce(cfg->'products', '[]'::jsonb))
    where value->>'sku' = sku;

    insert into public.shop_order_games(order_id, game_slug, game_title, price_cents)
    values (oid, sku, game->>'name_en', (game->>'price_cents')::integer);

    insert into public.order_items(order_id, product_name, quantity, unit_price_cents)
    values (oid, game->>'name_en', 1, (game->>'price_cents')::integer);
  end loop;

  return jsonb_build_object('order_id', oid, 'total', total, 'lines', lines);
end;
$$;

revoke all on function public.shop_prepare_mixed_checkout(uuid,text[],text[],jsonb,text[],integer,text[]) from public, anon, authenticated;
grant execute on function public.shop_prepare_mixed_checkout(uuid,text[],text[],jsonb,text[],integer,text[]) to service_role;
