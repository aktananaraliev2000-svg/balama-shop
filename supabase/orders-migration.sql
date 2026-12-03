-- Additive migration for existing Supabase projects. Does not alter existing rows.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(12, 2) not null check (total >= 0),
  status text not null default 'new' check (status in ('new', 'confirmed', 'shipped', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
alter table public.orders enable row level security;
drop policy if exists "Customers can create new orders" on public.orders;
drop policy if exists "Admins can read orders" on public.orders;
create policy "Admins can read orders" on public.orders for select to authenticated using (public.is_admin());
drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders" on public.orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.orders to authenticated;

create or replace function public.create_order(order_items jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  order_id uuid := gen_random_uuid();
  item jsonb;
  product_row public.products%rowtype;
  quantity integer;
  saved_items jsonb := '[]'::jsonb;
  order_total numeric(12, 2) := 0;
begin
  if jsonb_typeof(order_items) <> 'array' or jsonb_array_length(order_items) = 0 then
    raise exception 'Order must include at least one item';
  end if;
  for item in select value from jsonb_array_elements(order_items) loop
    begin
      quantity := (item ->> 'quantity')::integer;
      select * into strict product_row from public.products where id = (item ->> 'product_id')::uuid and in_stock;
    exception when others then
      raise exception 'Order contains an unavailable product or invalid quantity';
    end;
    if quantity < 1 or quantity > 99 then raise exception 'Invalid quantity'; end if;
    saved_items := saved_items || jsonb_build_array(jsonb_build_object(
      'product_id', product_row.id, 'name', product_row.name, 'price', product_row.price, 'quantity', quantity));
    order_total := order_total + product_row.price * quantity;
  end loop;
  insert into public.orders(id, items, total, status) values(order_id, saved_items, order_total, 'new');
  return order_id;
end $$;
revoke all on function public.create_order(jsonb) from public;
grant execute on function public.create_order(jsonb) to anon, authenticated;

do $$
declare target_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach target_table in array array['orders'] loop
      if not exists (select 1 from pg_publication_tables pgt where pubname = 'supabase_realtime' and schemaname = 'public' and pgt.tablename = target_table) then
        execute format('alter publication supabase_realtime add table public.%I', target_table);
      end if;
    end loop;
  end if;
end $$;

