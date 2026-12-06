-- Gestão Solidária: esquema base do banco (somente estrutura)
-- Execute este arquivo primeiro; depois execute as migrações incrementais
-- desta pasta, em ordem (20261117000100_organization_settings.sql e
-- 20261120000100_persistent_trash.sql). As colunas deleted_at já constam aqui
-- e a migração da lixeira é idempotente.
-- Não contém dados, chaves nem segredos. Pode ser executado mais de uma vez.
-- Gerado a partir da estrutura do projeto Supabase de demonstração.

set check_function_bodies = off;

-- 1. Tabelas ---------------------------------------------------------------

create table if not exists public.organizations (
  id         uuid primary key default gen_random_uuid(),
  org_name   text not null default '',
  cnpj       text not null default '',
  city       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id         uuid references auth.users(id) on delete set null,
  email           text not null,
  role            text not null default 'viewer'
                  check (role in ('admin', 'operator', 'viewer')),
  created_at      timestamptz not null default now()
);

-- 2. Funções auxiliares (usadas pelos valores padrão e pelas políticas RLS) --

create or replace function public.current_user_organization_id()
returns uuid
language sql stable security definer
set search_path to 'public'
as $$
  select organization_id
  from public.organization_members
  where user_id = auth.uid()
     or lower(trim(email)) = lower(trim(auth.jwt() ->> 'email'))
  order by (user_id = auth.uid()) desc, created_at asc
  limit 1;
$$;

create or replace function public.current_user_org_role()
returns text
language sql stable security definer
set search_path to 'public'
as $$
  select role
  from public.organization_members
  where user_id = auth.uid()
     or lower(trim(email)) = lower(trim(auth.jwt() ->> 'email'))
  order by (user_id = auth.uid()) desc, created_at asc
  limit 1;
$$;

create or replace function public.is_attendance_authorized()
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(public.current_user_org_role() in ('admin', 'operator'), false);
$$;

create table if not exists public.beneficiaries (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  contact          text,
  category         text,
  created_at       timestamptz not null default timezone('utc'::text, now()),
  created_by_name  text,
  deleted_at       timestamptz,
  organization_id  uuid not null default public.current_user_organization_id()
                   references public.organizations(id) on delete cascade
);

create table if not exists public.attendances (
  id               uuid primary key default gen_random_uuid(),
  beneficiary_id   uuid not null references public.beneficiaries(id) on delete cascade,
  type             text not null,
  description      text,
  date             timestamptz not null default timezone('utc'::text, now()),
  created_at       timestamptz not null default timezone('utc'::text, now()),
  created_by_name  text,
  deleted_at       timestamptz,
  amount_cents     bigint not null default 0 check (amount_cents >= 0),
  organization_id  uuid not null default public.current_user_organization_id()
                   references public.organizations(id) on delete cascade
);

create table if not exists public.support_types (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  created_at       timestamptz not null default timezone('utc'::text, now()),
  deleted_at       timestamptz,
  organization_id  uuid not null default public.current_user_organization_id()
                   references public.organizations(id) on delete cascade
);

-- 3. Índices ---------------------------------------------------------------

create unique index if not exists organization_members_email_lower_idx
  on public.organization_members (lower(trim(both from email)));
create index if not exists organization_members_org_id_idx
  on public.organization_members (organization_id);
create index if not exists organization_members_user_id_idx
  on public.organization_members (user_id);
create index if not exists beneficiaries_organization_id_idx
  on public.beneficiaries (organization_id);
create index if not exists attendances_organization_id_idx
  on public.attendances (organization_id);
create index if not exists support_types_organization_id_idx
  on public.support_types (organization_id);
-- Nome de tipo de apoio único por instituição entre os registros ativos
create unique index if not exists support_types_org_name_active_idx
  on public.support_types (organization_id, lower(trim(both from name)))
  where deleted_at is null;

-- 4. Funções (RPC) chamadas pelo aplicativo -------------------------------------

create or replace function public.link_current_user_membership()
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
begin
  if v_user_id is null or v_email = '' then
    return;
  end if;

  update public.organization_members
     set user_id = v_user_id
   where user_id is null
     and lower(trim(email)) = v_email;
end;
$$;

create or replace function public.create_organization_with_admin(
  p_org_name text,
  p_cnpj text default '',
  p_city text default ''
)
returns uuid
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_org_name text := trim(coalesce(p_org_name, ''));
  v_cnpj text := trim(coalesce(p_cnpj, ''));
  v_city text := trim(coalesce(p_city, ''));
  v_existing_org_id uuid;
  v_new_org_id uuid;
begin
  if v_user_id is null or v_email = '' then
    raise exception 'Usuário não autenticado.';
  end if;

  if v_org_name = '' then
    raise exception 'Informe o nome da instituição.';
  end if;

  -- Sincroniza convite pendente, se existir
  update public.organization_members
     set user_id = v_user_id
   where user_id is null
     and lower(trim(email)) = v_email;

  -- Evita duplicidade caso o usuário já pertença a uma instituição
  select organization_id
    into v_existing_org_id
    from public.organization_members
   where user_id = v_user_id
      or lower(trim(email)) = v_email
   limit 1;

  if v_existing_org_id is not null then
    return v_existing_org_id;
  end if;

  insert into public.organizations (org_name, cnpj, city)
  values (v_org_name, v_cnpj, v_city)
  returning id into v_new_org_id;

  insert into public.organization_members (organization_id, user_id, email, role)
  values (v_new_org_id, v_user_id, v_email, 'admin');

  insert into public.support_types (organization_id, name)
  values
    (v_new_org_id, 'Cesta Básica'),
    (v_new_org_id, 'Kits de Higiene e Limpeza'),
    (v_new_org_id, 'Roupas e Calçados'),
    (v_new_org_id, 'Saúde e Medicamentos'),
    (v_new_org_id, 'Outros');

  return v_new_org_id;
end;
$$;

revoke all on function public.create_organization_with_admin(text, text, text) from public;
revoke all on function public.link_current_user_membership() from public;
grant execute on function public.create_organization_with_admin(text, text, text) to authenticated;
grant execute on function public.link_current_user_membership() to authenticated;
grant execute on function public.current_user_organization_id() to authenticated;
grant execute on function public.current_user_org_role() to authenticated;
grant execute on function public.is_attendance_authorized() to authenticated;

-- 5. Row Level Security -------------------------------------------------------

alter table public.organizations        enable row level security;
alter table public.organization_members enable row level security;
alter table public.beneficiaries        enable row level security;
alter table public.attendances          enable row level security;
alter table public.support_types        enable row level security;

grant select, insert, update, delete on
  public.organizations, public.organization_members, public.beneficiaries,
  public.attendances, public.support_types
to authenticated;

-- organizations
drop policy if exists "Members can view their organization" on public.organizations;
create policy "Members can view their organization" on public.organizations
  for select to authenticated using (id = public.current_user_organization_id());
drop policy if exists "Authenticated users can create an organization" on public.organizations;
create policy "Authenticated users can create an organization" on public.organizations
  for insert to authenticated with check (auth.uid() is not null);
drop policy if exists "Admins can update their organization" on public.organizations;
create policy "Admins can update their organization" on public.organizations
  for update to authenticated
  using (id = public.current_user_organization_id() and public.current_user_org_role() = 'admin')
  with check (id = public.current_user_organization_id() and public.current_user_org_role() = 'admin');

-- organization_members
drop policy if exists "Members can view their organization team" on public.organization_members;
create policy "Members can view their organization team" on public.organization_members
  for select to authenticated
  using (organization_id = public.current_user_organization_id()
         or lower(trim(email)) = lower(trim(auth.jwt() ->> 'email')));
drop policy if exists "Admins can add team members or user can bootstrap own org" on public.organization_members;
create policy "Admins can add team members or user can bootstrap own org" on public.organization_members
  for insert to authenticated
  with check (
    (organization_id = public.current_user_organization_id() and public.current_user_org_role() = 'admin')
    or (lower(trim(email)) = lower(trim(auth.jwt() ->> 'email'))
        and role = 'admin'
        and public.current_user_organization_id() is null)
  );
drop policy if exists "Admins can update team members" on public.organization_members;
create policy "Admins can update team members" on public.organization_members
  for update to authenticated
  using (organization_id = public.current_user_organization_id() and public.current_user_org_role() = 'admin')
  with check (organization_id = public.current_user_organization_id() and public.current_user_org_role() = 'admin');
drop policy if exists "Admins can remove team members" on public.organization_members;
create policy "Admins can remove team members" on public.organization_members
  for delete to authenticated
  using (organization_id = public.current_user_organization_id() and public.current_user_org_role() = 'admin');

-- beneficiaries
drop policy if exists "Org members can view beneficiaries" on public.beneficiaries;
create policy "Org members can view beneficiaries" on public.beneficiaries
  for select to authenticated using (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can insert beneficiaries" on public.beneficiaries;
create policy "Org members can insert beneficiaries" on public.beneficiaries
  for insert to authenticated with check (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can update beneficiaries" on public.beneficiaries;
create policy "Org members can update beneficiaries" on public.beneficiaries
  for update to authenticated
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can delete beneficiaries" on public.beneficiaries;
create policy "Org members can delete beneficiaries" on public.beneficiaries
  for delete to authenticated using (organization_id = public.current_user_organization_id());

-- attendances (escrita restrita aos papéis admin e operator)
drop policy if exists "Org members can view attendances" on public.attendances;
create policy "Org members can view attendances" on public.attendances
  for select to authenticated using (organization_id = public.current_user_organization_id());
drop policy if exists "Authorized org roles can insert attendances" on public.attendances;
create policy "Authorized org roles can insert attendances" on public.attendances
  for insert to authenticated
  with check (organization_id = public.current_user_organization_id()
              and public.current_user_org_role() in ('admin', 'operator'));
drop policy if exists "Authorized org roles can update attendances" on public.attendances;
create policy "Authorized org roles can update attendances" on public.attendances
  for update to authenticated
  using (organization_id = public.current_user_organization_id()
         and public.current_user_org_role() in ('admin', 'operator'))
  with check (organization_id = public.current_user_organization_id()
              and public.current_user_org_role() in ('admin', 'operator'));
drop policy if exists "Authorized org roles can delete attendances" on public.attendances;
create policy "Authorized org roles can delete attendances" on public.attendances
  for delete to authenticated
  using (organization_id = public.current_user_organization_id()
         and public.current_user_org_role() in ('admin', 'operator'));

-- support_types
drop policy if exists "Org members can view support types" on public.support_types;
create policy "Org members can view support types" on public.support_types
  for select to authenticated using (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can insert support types" on public.support_types;
create policy "Org members can insert support types" on public.support_types
  for insert to authenticated with check (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can update support types" on public.support_types;
create policy "Org members can update support types" on public.support_types
  for update to authenticated
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());
drop policy if exists "Org members can delete support types" on public.support_types;
create policy "Org members can delete support types" on public.support_types
  for delete to authenticated using (organization_id = public.current_user_organization_id());
