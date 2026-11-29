-- Supabase (PostgreSQL + Auth + RLS) схема для «Чердак Медиа»
-- Выполните этот скрипт в Supabase Dashboard -> SQL Editor

-- 1. Профили пользователей (связаны с auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'reader' check (role in ('reader', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Профиль виден владельцу" on public.profiles
  for select using (auth.uid() = id);

create policy "Обновление своего профиля" on public.profiles
  for update using (auth.uid() = id);

-- Автоматическое создание профиля при регистрации
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (new.id, new.email, split_part(new.email, '@', 1), 'reader');
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Статьи журнала
create table if not exists public.articles (
  id text primary key,
  external_id text unique,
  status text not null default 'published' check (status in ('published', 'hidden')),
  source text not null default 'Telegram',
  source_url text,
  rubric text not null default 'Литература',
  title text not null,
  excerpt text not null,
  body jsonb not null default '[]'::jsonb,
  quote text,
  author text not null default 'Редакция Чердака',
  image text,
  read_time text not null default '5 мин',
  date text not null,
  created_at timestamptz not null default now()
);

alter table public.articles enable row level security;

create policy "Опубликованные статьи видны всем" on public.articles
  for select using (
    status = 'published'
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Админ может управлять статьями" on public.articles
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- 3. Закладки читателей
create table if not exists public.bookmarks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id text not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, article_id)
);

alter table public.bookmarks enable row level security;

create policy "Пользователь управляет своими закладками" on public.bookmarks
  for all using (auth.uid() = user_id);

-- 4. Личные заметки к статьям
create table if not exists public.reading_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id text not null references public.articles(id) on delete cascade,
  note_text text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, article_id)
);

alter table public.reading_notes enable row level security;

create policy "Пользователь управляет своими заметками" on public.reading_notes
  for all using (auth.uid() = user_id);

-- 5. Настройки интеграций (Telegram / Instagram / Редакция)
create table if not exists public.integration_settings (
  id int primary key default 1 check (id = 1),
  telegram_channel text not null default 'photopoisen',
  telegram_auto_sync boolean not null default true,
  instagram_url text not null default 'https://instagram.com',
  editorial_contact text not null default 'https://t.me/mgotsk',
  updated_at timestamptz not null default now()
);

alter table public.integration_settings enable row level security;

create policy "Настройки интеграций видны всем" on public.integration_settings
  for select using (true);

create policy "Админ обновляет интеграции" on public.integration_settings
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

insert into public.integration_settings (id) values (1) on conflict (id) do nothing;

-- Вспомогательная функция проверки роли админа без рекурсии в RLS
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql stable security definer set search_path = public;

-- 6. Управление ролями администраторов (только для действующих админов)
drop policy if exists "Админ видит все профили" on public.profiles;
create policy "Админ видит все профили" on public.profiles
  for select using (public.is_admin());

drop policy if exists "Опубликованные статьи видны всем" on public.articles;
create policy "Опубликованные статьи видны всем" on public.articles
  for select using (status = 'published' or public.is_admin());

drop policy if exists "Админ может управлять статьями" on public.articles;
create policy "Админ может управлять статьями" on public.articles
  for all using (public.is_admin());

drop policy if exists "Админ обновляет интеграции" on public.integration_settings;
create policy "Админ обновляет интеграции" on public.integration_settings
  for all using (public.is_admin());

create or replace function public.set_user_role_by_email(target_email text, new_role text)
returns void as $$
declare
  caller_is_admin boolean;
begin
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) into caller_is_admin;

  if not caller_is_admin then
    raise exception 'Только администратор может изменять роли';
  end if;

  if new_role not in ('reader', 'admin') then
    raise exception 'Недопустимая роль: %', new_role;
  end if;

  update public.profiles
  set role = new_role
  where lower(email) = lower(trim(target_email));

  if not found then
    raise exception 'Пользователь с email % не найден (сначала он должен зарегистрироваться на сайте)', target_email;
  end if;
end;
$$ language plpgsql security definer;

-- 7. Публичные комментарии читателей под статьями
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  article_id text not null references public.articles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  comment_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_article on public.comments (article_id, created_at desc);

alter table public.comments enable row level security;

create policy "Комментарии видны всем" on public.comments
  for select using (true);

create policy "Авторизованный пользователь добавляет комментарий" on public.comments
  for insert with check (auth.uid() = user_id);

create policy "Удаление своего комментария или админом" on public.comments
  for delete using (auth.uid() = user_id or public.is_admin());

-- 8. Выделенные цитаты-закладки и примечания к фрагментам текста
create table if not exists public.highlights (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id text not null references public.articles(id) on delete cascade,
  quote_text text not null,
  note_text text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_highlights_user_article on public.highlights (user_id, article_id, created_at desc);

alter table public.highlights enable row level security;

create policy "Пользователь управляет своими цитатами и примечаниями" on public.highlights
  for all using (auth.uid() = user_id);

-- 9. Хэштеги к статьям
alter table public.articles
  add column if not exists tags jsonb not null default '[]'::jsonb;
