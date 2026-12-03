-- Балама дүкөнүнүн Supabase схемасы.
-- Үлгү товарлардын description талаасында "Үлгү товар" деп белгиленген.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid not null references public.categories(id) on delete restrict,
  price numeric(12, 2) not null check (price >= 0),
  old_price numeric(12, 2) check (old_price is null or old_price >= 0),
  description text not null default '',
  features text[] not null default '{}',
  specs jsonb not null default '{}'::jsonb,
  images text[] not null default '{}',
  in_stock boolean not null default true,
  featured boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists products_category_id_idx on public.products(category_id);
create index if not exists products_created_at_idx on public.products(created_at desc);

create table if not exists public.admin_users (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- Orders are created by checkout and can only be read or managed by admins.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(12, 2) not null check (total >= 0),
  status text not null default 'new' check (status in ('new', 'confirmed', 'shipped', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders(created_at desc);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.admin_users enable row level security;
alter table public.orders enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.admin_users
      where email = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories for select to anon, authenticated using (true);
drop policy if exists "Admins can insert categories" on public.categories;
create policy "Admins can insert categories"
  on public.categories for insert to authenticated with check (public.is_admin());
drop policy if exists "Admins can update categories" on public.categories;
create policy "Admins can update categories"
  on public.categories for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can delete categories" on public.categories;
create policy "Admins can delete categories"
  on public.categories for delete to authenticated using (public.is_admin());

drop policy if exists "Public can read products" on public.products;
create policy "Public can read products"
  on public.products for select to anon, authenticated using (true);
drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
  on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
  on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
  on public.products for delete to authenticated using (public.is_admin());

drop policy if exists "Admins can read admin allowlist" on public.admin_users;
drop policy if exists "Admins can manage admin allowlist" on public.admin_users;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.sync_admin_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if lower(new.email) is distinct from lower(old.email) then
    update public.admin_users set email = lower(new.email) where email = lower(old.email);
  end if;
  return new;
end $$;
revoke all on function public.sync_admin_email() from public;
drop trigger if exists sync_admin_allowlist_email on auth.users;
create trigger sync_admin_allowlist_email after update of email on auth.users
  for each row execute function public.sync_admin_email();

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

-- Enable live catalog refresh when Supabase Realtime is available.
do $$
declare target_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach target_table in array array['products', 'categories'] loop
      if not exists (select 1 from pg_publication_tables pgt where pubname = 'supabase_realtime' and schemaname = 'public' and pgt.tablename = target_table) then
        execute format('alter publication supabase_realtime add table public.%I', target_table);
      end if;
    end loop;
  end if;
end $$;

insert into public.categories (name, slug, sort_order) values
  ('Коляскалар', 'strollers', 0),
  ('Велоколяскалар', 'tricycles', 1),
  ('Балдар велосипеддери', 'kids-bicycles', 2),
  ('Манеждер', 'playpens', 3),
  ('Тамактандыруучу стульчиктер', 'high-chairs', 4),
  ('Башка товарлар', 'other', 5)
on conflict (slug) do update set
  name = excluded.name,
  sort_order = excluded.sort_order;

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');
drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins can delete product images" on storage.objects;
create policy "Admins can delete product images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- Бардык баштапкы товарлар жана жаңы категориялар үчүн үлгү маалыматтар.
with seed(name, category_slug, price, old_price, description, features, specs, images, in_stock, featured) as (
  values
    ('Ак Жол коляскасы', 'strollers', 34500, null::numeric, 'Үлгү товар. 0–3 жаштагы бөбөктөргө ылайыкталган жайлуу жана ишенимдүү коляска.', array['Жеңил бүктөлүүчү алкак','Коопсуз беш чекиттүү кур','Күндөн коргоочу чоң чатыр'], '{"Жаш курагы":"0–3 жаш","Салмагы":"22 кг чейин","Түстөрү":"Ак, көк, жашыл"}'::jsonb, array['/images/product-01.jpeg'], true, true),
    ('Тун Төгүз коляскасы', 'strollers', 28900, null, 'Үлгү товар. Күн сайын колдонууга ыңгайлуу, жеңил башкарылуучу коляска.', array['Ыңгайлуу сактоо себети','Жумшак жүрүш үчүн дөңгөлөктөр'], '{"Жаш курагы":"0–4 жаш","Өлчөмү":"82 × 54 × 32 см","Түстөрү":"Ак, сары, кызыл"}'::jsonb, array['/images/product-02.jpeg'], true, false),
    ('Ак Жол Премиум', 'strollers', 45000, null, 'Үлгү товар. Шаарда сейилдөөгө жана сапарга ылайыкталган премиум коляска.', array['Алюминий алкак','Коопсуздук курлары','Кең чатыр'], '{"Жаш курагы":"0–3 жаш","Материалы":"Алюминий, кездеме","Түстөрү":"Ак, кара, жашыл"}'::jsonb, array['/images/product-03.jpeg'], true, true),
    ('Жеткинчек коляскасы', 'strollers', 31200, null, 'Үлгү товар. Кичинекейиңиз менен күн сайын сейилдөөгө ылайыктуу.', array['Тез бүктөлөт','Ыңгайлуу тутка'], '{"Жаш курагы":"0–5 жаш","Салмагы":"Жеңил алкак","Түстөрү":"Ак, көк, жашыл"}'::jsonb, array['/images/product-04.jpeg'], true, false),
    ('Ак Түн коляскасы', 'strollers', 39800, null, 'Үлгү товар. Жайлуу отургучу жана ишенимдүү дөңгөлөктөрү бар коляска.', array['Жумшак отургуч','Күндөн коргоочу чатыр'], '{"Жаш курагы":"0–4 жаш","Түстөрү":"Ак, кара, сары"}'::jsonb, array['/images/product-05.jpeg'], true, false),
    ('Балдарга коляскасы', 'strollers', 26500, null, 'Үлгү товар. Үй-бүлөлүк сейилдер үчүн ыңгайлуу жана ишенимдүү тандоо.', array['Коопсуз кур','Сактоо себети'], '{"Жаш курагы":"0–6 жаш","Түстөрү":"Ак, көк, сары"}'::jsonb, array['/images/product-06.jpeg'], true, false),
    ('Премиум Жол коляскасы', 'strollers', 48500, null, 'Үлгү товар. Ар бир сейилге ылайык сапаттуу жана ыңгайлуу коляска.', array['Бекем алкак','Жумшак жүрүш','Кең чатыр'], '{"Жаш курагы":"0–3 жаш","Материалы":"Алюминий, кездеме","Түстөрү":"Ак, кара, жашыл"}'::jsonb, array['/images/product-07.jpeg'], true, true),
    ('Ак Жол велосипеди', 'kids-bicycles', 18500, null, 'Үлгү товар. 3–6 жаштагы балдар үчүн коопсуз велосипед.', array['Бекем болот алкак','Коопсуз кол тормозу','Кошумча каптал дөңгөлөктөр'], '{"Жаш курагы":"3–6 жаш","Дөңгөлөк":"12 дюйм","Түстөрү":"Көк, сары, кызыл"}'::jsonb, array['/images/product-08.jpeg'], true, true),
    ('Тун Төгүз велосипеди', 'kids-bicycles', 22000, null, 'Үлгү товар. Жеңил башкарылуучу балдар велосипеди.', array['Баланын боюна ылайык отургуч','Тайгаланбаган кармагычтар'], '{"Жаш курагы":"5–8 жаш","Дөңгөлөк":"14 дюйм","Түстөрү":"Көк, сары, кара"}'::jsonb, array['/images/product-09.jpeg'], true, false),
    ('Ак Түн велосипеди', 'kids-bicycles', 25500, null, 'Үлгү товар. Үй-бүлөлүк сейилдер үчүн бекем велосипед.', array['Болот алкак','Коопсуз тормоз'], '{"Жаш курагы":"6–10 жаш","Дөңгөлөк":"16 дюйм","Түстөрү":"Көк, сары, кызыл"}'::jsonb, array['/images/product-10.jpeg'], true, true),
    ('Балдарга велосипеди', 'kids-bicycles', 16900, null, 'Үлгү товар. Алгачкы велосипед үчүн ыңгайлуу модель.', array['Жеңил башкаруу','Кошумча каптал дөңгөлөктөр'], '{"Жаш курагы":"3–6 жаш","Дөңгөлөк":"12 дюйм","Түстөрү":"Көк, сары, кызыл"}'::jsonb, array['/images/product-11.jpeg'], true, false),
    ('Премиум Жол велосипеди', 'kids-bicycles', 31000, null, 'Үлгү товар. Чоңураак балдарга ылайык ишенимдүү велосипед.', array['Бекем алкак','Жөнгө салынуучу отургуч'], '{"Жаш курагы":"8–12 жаш","Дөңгөлөк":"18 дюйм","Түстөрү":"Көк, сары, кара"}'::jsonb, array['/images/product-12.jpeg'], true, false),
    ('Шамал велоколяскасы', 'tricycles', 12500, null, 'Үлгү товар. Алгачкы сейилдер үчүн туруктуу үч дөңгөлөктүү велоколяска.', array['Үч дөңгөлөк','Ата-эне үчүн түрткүч тутка','Коопсуздук куру'], '{"Жаш курагы":"1–4 жаш","Өзгөчөлүгү":"Туруктуу үч дөңгөлөк"}'::jsonb, array['/images/product-08.jpeg'], true, false),
    ('Күн нуру велоколяскасы', 'tricycles', 14900, null, 'Үлгү товар. Күндөн коргоочу чатыры бар ыңгайлуу велоколяска.', array['Күндөн коргоочу чатыр','Бут коюучу таяныч'], '{"Жаш курагы":"1–5 жаш","Өзгөчөлүгү":"Жөнгө салынуучу тутка"}'::jsonb, array['/images/product-09.jpeg'], true, false),
    ('Жайлуу Манеж', 'playpens', 8900, null, 'Үлгү товар. Үйдө бөбөк үчүн коопсуз ойноо жана эс алуу мейкиндиги.', array['Бекем каркас','Дем алуучу тор капталдар','Бүктөп сактоого ыңгайлуу'], '{"Материалы":"Металл каркас, кездеме","Жаш курагы":"0–3 жаш"}'::jsonb, array['/images/product-13.jpeg'], true, false),
    ('Кыял Манежи', 'playpens', 11200, null, 'Үлгү товар. Бөлмөгө оңой жайгашуучу, ыңгайлуу бүктөлмө манеж.', array['Бүктөлмө конструкция','Жумшак түбү','Капталдагы тор терезелер'], '{"Өлчөмү":"120 × 60 см","Жаш курагы":"0–3 жаш"}'::jsonb, array['/images/product-14.jpeg'], true, false),
    ('Бөбөк стульчиги', 'high-chairs', 7600, null, 'Үлгү товар. Бөбөктүн тамактануусуна арналган ыңгайлуу стульчик.', array['Коопсуздук куру','Жуулуучу үстөлчө','Жөнгө салынуучу отургуч'], '{"Жаш курагы":"6 айдан","Материалы":"Металл, пластик"}'::jsonb, array['/images/product-15.jpeg'], true, false),
    ('Ынтымак стульчиги', 'high-chairs', 9800, null, 'Үлгү товар. Тамактандырууга жана күнүмдүк колдонууга ылайык стульчик.', array['Бекем таяныч','Алынуучу үстөлчө','Бүктөп коюуга болот'], '{"Жаш курагы":"6 айдан","Өзгөчөлүгү":"Бийиктиги жөнгө салынат"}'::jsonb, array['/images/product-16.jpeg'], true, false),
    ('Бөбөккө жумшак отургуч', 'other', 4200, null, 'Үлгү товар. Бөбөккө ыңгайлуу жана жумшак отургуч.', array['Жумшак каптама','Жеңил тазаланат'], '{"Материалы":"Жумшак кездеме","Түсү":"Ачык"}'::jsonb, array['/images/product-17.jpeg'], true, false),
    ('Сейилге керектүү топтом', 'other', 5500, null, 'Үлгү товар. Күнүмдүк сейилге керектүү буюмдардын үлгү топтому.', array['Ыңгайлуу колдонуу','Жеңил сактоо'], '{"Курамы":"Үлгү топтом","Колдонуу":"Күнүмдүк"}'::jsonb, array['/images/product-18.jpeg'], true, false)
)
insert into public.products (
  name, category_id, price, old_price, description, features, specs,
  images, in_stock, featured, is_sample
)
select
  seed.name, categories.id, seed.price, seed.old_price, seed.description,
  seed.features, seed.specs, seed.images, seed.in_stock, seed.featured, true
from seed
join public.categories on categories.slug = seed.category_slug
where not exists (
  select 1 from public.products existing where existing.name = seed.name
);

-- Refresh local/sample image paths for already-created seed products.
update public.products set images = array['/images/product-24.jpeg'] where name = 'Ак Жол коляскасы';
update public.products set images = array['/images/product-26.jpeg'] where name = 'Тун Төгүз коляскасы';
update public.products set images = array['/images/product-28.jpeg'] where name = 'Ак Жол Премиум';
update public.products set images = array['/images/product-14.jpeg'] where name = 'Жеткинчек коляскасы';
update public.products set images = array['/images/product-01.jpeg'] where name = 'Ак Түн коляскасы';
update public.products set images = array['/images/product-18.jpeg'] where name = 'Балдарга коляскасы';
update public.products set images = array['/images/product-29.jpeg'] where name = 'Премиум Жол коляскасы';
update public.products set images = array['/images/product-20.jpeg'] where name = 'Ак Жол велосипеди';
update public.products set images = array['/images/product-20.jpeg'] where name = 'Тун Төгүз велосипеди';
update public.products set images = array['/images/product-20.jpeg'] where name = 'Ак Түн велосипеди';
update public.products set images = array['/images/product-20.jpeg'] where name = 'Балдарга велосипеди';
update public.products set images = array['/images/product-20.jpeg'] where name = 'Премиум Жол велосипеди';
update public.products set images = array['/images/product-23.jpeg'] where name = 'Шамал велоколяскасы';
update public.products set images = array['/images/product-12.jpeg'] where name = 'Күн нуру велоколяскасы';
update public.products set images = array['/images/product-22.jpeg'] where name = 'Жайлуу Манеж';
update public.products set images = array['/images/product-03.jpeg'] where name = 'Кыял Манежи';
update public.products set images = array['/images/product-19.jpeg'] where name = 'Бөбөк стульчиги';
update public.products set images = array['/images/product-25.jpeg'] where name = 'Ынтымак стульчиги';
update public.products set images = array['/images/product-27.jpeg'] where name = 'Бөбөккө жумшак отургуч';
update public.products set images = array['/images/product-17.jpeg'] where name = 'Сейилге керектүү топтом';

