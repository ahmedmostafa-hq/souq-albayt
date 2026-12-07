-- سوق البيت — Supabase schema, roles, security, seed
-- Run once in the Supabase SQL editor for project trzcxqwcqaiqvlalmtos

create extension if not exists pgcrypto;

-- allow helper functions to reference tables created later in this script
set check_function_bodies = off;

-- ---------- helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), '');
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() in ('admin','sales','inventory');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin';
$$;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text not null default 'customer' check (role in ('admin','sales','inventory','customer')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text default 'عام',
  price numeric(12,2) not null default 0,
  cost numeric(12,2) not null default 0,
  stock numeric(14,3) not null default 0,
  unit text not null default 'قطعة',
  by_weight boolean not null default false,
  barcode text unique,
  carton_barcode text,
  units_per_carton integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence if not exists public.sale_seq start 1000;

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  customer_uid uuid,
  customer_name text,
  phone text,
  address text,
  note text,
  subtotal numeric(12,2) not null default 0,
  delivery numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  payment text default 'cash',
  channel text not null default 'online' check (channel in ('pos','online')),
  status text not null default 'new' check (status in ('new','preparing','delivered','canceled','returned')),
  cashier_uid uuid,
  cashier_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  price numeric(12,2) not null default 0,
  qty numeric(14,3) not null default 0,
  unit text default 'قطعة'
);

create table if not exists public.returns (
  id uuid primary key default gen_random_uuid(),
  code text,
  sale_id uuid references public.sales(id) on delete set null,
  sale_code text,
  total numeric(12,2) not null default 0,
  reason text,
  by_uid uuid,
  by_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.return_items (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text,
  price numeric(12,2) default 0,
  qty numeric(14,3) default 0
);

create table if not exists public.settings (
  id text primary key default 'store',
  store_name text default 'سوق البيت',
  tagline text default 'بقالة وسوبر ماركت — توصيل لحد باب البيت',
  phone text default '',
  address text default 'القاهرة، مصر',
  currency text default 'ج.م',
  tax_rate numeric(5,2) default 0,
  delivery_fee numeric(12,2) default 15,
  free_delivery_over numeric(12,2) default 300,
  low_stock_threshold numeric(14,3) default 10
);
insert into public.settings (id) values ('store') on conflict (id) do nothing;

-- ---------- atomic sale (works for the till and the online shop) ----------
create or replace function public.place_sale(
  p_items jsonb, p_channel text default 'online', p_payment text default 'cash',
  p_customer_name text default null, p_phone text default null, p_address text default null,
  p_note text default null, p_delivery numeric default 0
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.my_role();
  v_sale_id uuid;
  v_code text;
  v_subtotal numeric := 0;
  it jsonb;
  v_stock numeric;
begin
  if v_uid is null then raise exception 'لازم تسجل دخول الأول'; end if;
  if p_channel = 'pos' and v_role not in ('admin','sales') then raise exception 'مش مسموح بالبيع من الحساب ده'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'الفاتورة فاضية'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_subtotal := v_subtotal + (coalesce((it->>'price')::numeric,0) * coalesce((it->>'qty')::numeric,0));
  end loop;

  insert into public.sales (customer_uid, customer_name, phone, address, note, subtotal, delivery, total,
                            payment, channel, status, cashier_uid, cashier_name)
  values (case when p_channel = 'online' then v_uid else null end, p_customer_name, p_phone, p_address, p_note,
          v_subtotal, p_delivery, v_subtotal + p_delivery, p_payment, p_channel,
          case when p_channel = 'pos' then 'delivered' else 'new' end,
          case when p_channel = 'pos' then v_uid else null end,
          case when p_channel = 'pos' then (select name from public.profiles where id = v_uid) else null end)
  returning id into v_sale_id;

  v_code := (case when p_channel = 'pos' then 'S-' else 'ORD-' end) || nextval('public.sale_seq');
  update public.sales set code = v_code where id = v_sale_id;

  for it in select * from jsonb_array_elements(p_items) loop
    insert into public.sale_items (sale_id, product_id, name, price, qty, unit)
    values (v_sale_id, nullif(it->>'productId','')::uuid, it->>'name',
            coalesce((it->>'price')::numeric,0), coalesce((it->>'qty')::numeric,0), coalesce(it->>'unit','قطعة'));

    if nullif(it->>'productId','') is not null then
      select stock into v_stock from public.products where id = (it->>'productId')::uuid for update;
      if v_stock is null then raise exception 'المنتج مش موجود';
      elsif v_stock < coalesce((it->>'qty')::numeric,0) then
        raise exception 'الكمية المتاحة من % هي % فقط', it->>'name', v_stock;
      end if;
      update public.products
         set stock = round(stock - coalesce((it->>'qty')::numeric,0), 3)
       where id = (it->>'productId')::uuid;
    end if;
  end loop;

  return v_code;
end $$;

-- ---------- returns restore stock ----------
create or replace function public.create_return(
  p_sale_id uuid, p_items jsonb, p_reason text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.my_role();
  v_id uuid; v_code text; v_total numeric := 0; v_sale_code text; it jsonb;
begin
  if v_role not in ('admin','sales') then raise exception 'المرتجعات للموظفين فقط'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_total := v_total + (coalesce((it->>'price')::numeric,0) * coalesce((it->>'qty')::numeric,0));
  end loop;
  select code into v_sale_code from public.sales where id = p_sale_id;
  insert into public.returns (sale_id, sale_code, total, reason, by_uid, by_name)
  values (p_sale_id, v_sale_code, v_total, p_reason, auth.uid(), (select name from public.profiles where id = auth.uid()))
  returning id into v_id;
  v_code := 'RET-' || (select count(*) + 1 from public.returns);
  update public.returns set code = v_code where id = v_id;
  for it in select * from jsonb_array_elements(p_items) loop
    insert into public.return_items (return_id, product_id, name, price, qty)
    values (v_id, nullif(it->>'productId','')::uuid, it->>'name',
            coalesce((it->>'price')::numeric,0), coalesce((it->>'qty')::numeric,0));
    if nullif(it->>'productId','') is not null then
      update public.products set stock = round(stock + coalesce((it->>'qty')::numeric,0), 3)
       where id = (it->>'productId')::uuid;
    end if;
  end loop;
  update public.sales set status = 'returned' where id = p_sale_id;
  return v_code;
end $$;

-- ---------- profile auto-creation on signup ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', new.email),
          case when lower(new.email) = 'ahmed.mostafa.hq@gmail.com' then 'admin' else 'customer' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- row level security ----------
alter table public.profiles     enable row level security;
alter table public.products     enable row level security;
alter table public.sales        enable row level security;
alter table public.sale_items   enable row level security;
alter table public.returns      enable row level security;
alter table public.return_items enable row level security;
alter table public.settings     enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select
  using (id = auth.uid() or public.is_staff());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for insert with check (public.is_admin());

drop policy if exists products_read on public.products;
create policy products_read on public.products for select using (true);
drop policy if exists products_staff_write on public.products;
create policy products_staff_write on public.products for all
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists sales_read on public.sales;
create policy sales_read on public.sales for select
  using (public.is_staff() or customer_uid = auth.uid());
drop policy if exists sales_update on public.sales;
create policy sales_update on public.sales for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists sales_delete on public.sales;
create policy sales_delete on public.sales for delete using (public.is_admin());

drop policy if exists sale_items_read on public.sale_items;
create policy sale_items_read on public.sale_items for select
  using (public.is_staff() or exists (select 1 from public.sales s where s.id = sale_id and s.customer_uid = auth.uid()));

drop policy if exists returns_read on public.returns;
create policy returns_read on public.returns for select using (public.is_staff());
drop policy if exists return_items_read on public.return_items;
create policy return_items_read on public.return_items for select using (public.is_staff());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- seed: 30 products ----------
insert into public.products (name, category, price, cost, stock, unit, by_weight, barcode, units_per_carton, carton_barcode) values
('أرز مصري فاخر','بقالة',32,24,40,'كيلو',true,'200100001000',10,'200100001000C'),
('سكر أبيض','بقالة',28,22,60,'كيلو',true,'200100001001',10,'200100001001C'),
('زيت عباد الشمس 1 لتر','بقالة',65,54,35,'لتر',false,'200100001002',0,null),
('مكرونة اسباجتي 400 جم','بقالة',12,9,80,'باكت',false,'200100001003',20,'200100001003C'),
('شاي العروسة 100 فتلة','بقالة',45,38,25,'علبة',false,'200100001004',0,null),
('نسكافيه جولد 100 جم','بقالة',95,82,18,'برطمان',false,'200100001005',0,null),
('فول مدمس 400 جم','بقالة',15,11,70,'علبة',false,'200100001006',0,null),
('تمر سيوي','بقالة',70,58,22,'كيلو',true,'200100001007',0,null),
('لبن جهينة','ألبان',38,32,45,'لتر',true,'200100001008',12,'200100001008C'),
('جبنة بيضاء','ألبان',55,46,30,'كيلو',true,'200100001009',0,null),
('زبادي طبيعي 170 جم','ألبان',9,7,90,'علبة',false,'200100001010',0,null),
('بيض بلدي 30 بيضة','ألبان',165,145,20,'طبق',false,'200100001011',0,null),
('خبز فينو 5 قطع','مخبوزات',5,3,120,'كيس',false,'200100001012',0,null),
('توست أبيض 600 جم','مخبوزات',25,19,35,'كيس',false,'200100001013',0,null),
('مياه معدنية 1.5 لتر','مشروبات',6,4,150,'زجاجة',false,'200100001014',12,'200100001014C'),
('عصير جوافة 1 لتر','مشروبات',20,15,40,'كرتونة',false,'200100001015',0,null),
('بيبسي 1 لتر','مشروبات',18,14,60,'زجاجة',false,'200100001016',12,'200100001016C'),
('شيبسي كبير','سناكس',25,19,70,'كيس',false,'200100001017',24,'200100001017C'),
('بسكويت شاي','سناكس',12,8,85,'باكت',false,'200100001018',0,null),
('صابون سائل 750 مل','عناية',45,36,25,'زجاجة',false,'200100001019',0,null),
('معجون أسنان 100 مل','عناية',40,31,30,'أنبوب',false,'200100001020',0,null),
('مناديل ورقية 200 منديل','عناية',60,48,20,'علبة',false,'200100001021',0,null),
('بطاريات AA عدد 4','مستلزمات',30,22,40,'باكت',false,'200100001022',0,null),
('طماطم','خضار وفاكهة',18,12,50,'كيلو',true,'200100001023',0,null),
('بطاطس','خضار وفاكهة',15,10,55,'كيلو',true,'200100001024',0,null),
('موز','خضار وفاكهة',30,22,30,'كيلو',true,'200100001025',0,null),
('تفاح أحمر','خضار وفاكهة',60,48,25,'كيلو',true,'200100001026',0,null),
('فراخ كاملة','لحوم',110,95,18,'كيلو',true,'200100001027',0,null),
('لانشون','لحوم',140,118,12,'كيلو',true,'200100001028',0,null),
('لحمة بقري','لحوم',380,340,10,'كيلو',true,'200100001029',0,null)
on conflict (barcode) do nothing;

-- ---------- grants (Supabase roles) ----------
grant usage on schema public to anon, authenticated;
grant select on public.products, public.settings to anon;
grant select, insert, update, delete on
  public.products, public.sales, public.sale_items, public.returns, public.return_items, public.profiles, public.settings
  to authenticated;
grant usage, select on sequence public.sale_seq to authenticated;
grant execute on function public.my_role() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.place_sale(jsonb, text, text, text, text, text, text, numeric) to authenticated;
grant execute on function public.create_return(uuid, jsonb, text) to authenticated;
