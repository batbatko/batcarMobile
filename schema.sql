create table public.cars (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 brand text not null, model text not null, year integer not null check(year between 1900 and 2100),
 price numeric not null check(price > 0), mileage integer not null check(mileage >= 0),
 fuel text not null, transmission text not null, negotiable boolean not null default false,
 description text not null, phone text not null, image_url text, created_at timestamptz default now()
);
alter table public.cars enable row level security;
create policy "Members read cars" on public.cars for select to authenticated using (true);
create policy "Owners add cars" on public.cars for insert to authenticated with check (auth.uid() = owner_id);
create policy "Owners edit cars" on public.cars for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Owners delete cars" on public.cars for delete to authenticated using (auth.uid() = owner_id);
create table public.favourites (user_id uuid references auth.users(id) on delete cascade, car_id uuid references public.cars(id) on delete cascade, primary key(user_id,car_id));
alter table public.favourites enable row level security;
create policy "Own favourites" on public.favourites for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
insert into storage.buckets(id,name,public) values ('car-photos','car-photos',true);
create policy "Upload own photos" on storage.objects for insert to authenticated with check (bucket_id = 'car-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Delete own photos" on storage.objects for delete to authenticated using (bucket_id = 'car-photos' and (storage.foldername(name))[1] = auth.uid()::text);
