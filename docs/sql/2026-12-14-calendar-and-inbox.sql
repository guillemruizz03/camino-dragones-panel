-- ============================================================================
-- PROPUESTA DE MIGRACIÓN · NO EJECUTADA
-- ============================================================================
-- Proyecto: camino-permisos-dev
-- Fecha de propuesta: 14 de diciembre de 2026
--
-- Este archivo NO se ha aplicado. No se ha modificado Supabase.
-- Antes de ejecutarlo hay que:
--   1. Confirmar el tipo real de los identificadores (text/uuid) con
--      docs/sql/schema-audit.sql.
--   2. Revisar duplicados de external_ref.
--   3. Revisar las políticas RLS y los permisos de los roles.
--   4. Aprobar el cambio de forma explícita.
--
-- Cambios propuestos:
--   A. Crear `demo_calendar_events` para reuniones editables.
--   B. Añadir a `demo_communications` los campos de bandeja de entrada.
--   C. Crear un índice único parcial para deduplicar por `external_ref`.
--
-- No se conceden permisos a roles públicos. RLS queda activo sin políticas,
-- igual que el resto de tablas del proyecto.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Comprobación previa de duplicados (ejecutar solo el SELECT)
-- ----------------------------------------------------------------------------
-- select external_ref, count(*)
-- from public.demo_communications
-- where external_ref is not null
-- group by external_ref
-- having count(*) > 1;

-- ----------------------------------------------------------------------------
-- A. Reuniones del calendario
-- ----------------------------------------------------------------------------
create table if not exists public.demo_calendar_events (
  id text primary key,
  title text not null,
  authority_id text references public.demo_authorities (id) on delete set null,
  permit_id text references public.demo_permits (id) on delete set null,
  description text not null default '',
  location text not null default '',
  participants text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text not null default '',
  status text not null default 'Programada',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint demo_calendar_events_status_check
    check (status in ('Programada', 'Realizada', 'Cancelada')),
  constraint demo_calendar_events_range_check
    check (ends_at > starts_at)
);

create index if not exists demo_calendar_events_starts_at_idx
  on public.demo_calendar_events (starts_at);

create index if not exists demo_calendar_events_permit_id_idx
  on public.demo_calendar_events (permit_id);

create index if not exists demo_calendar_events_authority_id_idx
  on public.demo_calendar_events (authority_id);

alter table public.demo_calendar_events enable row level security;

-- Sin políticas: el acceso será exclusivamente desde servidor con una
-- credencial privada, igual que las siete tablas existentes.

-- ----------------------------------------------------------------------------
-- B. Campos de bandeja de entrada en demo_communications
-- ----------------------------------------------------------------------------
alter table public.demo_communications
  add column if not exists from_name text,
  add column if not exists from_email text,
  add column if not exists received_at timestamptz,
  add column if not exists web_link text,
  add column if not exists gmail_thread_id text,
  add column if not exists review_status text default 'Pendiente',
  add column if not exists reviewed_at timestamptz,
  add column if not exists authority_id text references public.demo_authorities (id) on delete set null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'demo_communications_review_status_check'
  ) then
    alter table public.demo_communications
      add constraint demo_communications_review_status_check
      check (review_status in ('Pendiente', 'Revisada') or review_status is null);
  end if;
end $$;

create index if not exists demo_communications_received_at_idx
  on public.demo_communications (received_at desc);

create index if not exists demo_communications_review_status_idx
  on public.demo_communications (review_status);

-- ----------------------------------------------------------------------------
-- C. Deduplicación por referencia externa de Gmail
-- ----------------------------------------------------------------------------
-- Solo se crea si la comprobación previa no devuelve duplicados.
create unique index if not exists demo_communications_external_ref_key
  on public.demo_communications (external_ref)
  where external_ref is not null;

-- ----------------------------------------------------------------------------
-- Reversión propuesta (NO ejecutar sin aprobación)
-- ----------------------------------------------------------------------------
-- drop index if exists public.demo_communications_external_ref_key;
-- drop index if exists public.demo_communications_review_status_idx;
-- drop index if exists public.demo_communications_received_at_idx;
-- alter table public.demo_communications
--   drop constraint if exists demo_communications_review_status_check;
-- alter table public.demo_communications
--   drop column if exists authority_id,
--   drop column if exists reviewed_at,
--   drop column if exists review_status,
--   drop column if exists gmail_thread_id,
--   drop column if exists web_link,
--   drop column if exists received_at,
--   drop column if exists from_email,
--   drop column if exists from_name;
-- drop table if exists public.demo_calendar_events;
