-- ============================================================================
-- Auditoría de solo lectura del esquema `camino-permisos-dev`
-- ============================================================================
-- Este archivo contiene únicamente consultas SELECT sobre catálogos del
-- sistema. No ejecuta DDL, DML, migraciones ni cambios de permisos.
--
-- Uso previsto: pegarlo en el SQL Editor de Supabase (o psql) con una cuenta
-- de solo lectura y guardar la salida en docs/SCHEMA_AUDIT_RESULTS.md.
--
-- No incluye datos de filas: solo metadatos. Si se añaden recuentos, deben
-- ejecutarse por separado y con autorización explícita.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Columnas, tipos, nulabilidad y valores por defecto
-- ----------------------------------------------------------------------------
select
  c.table_name,
  c.ordinal_position,
  c.column_name,
  c.data_type,
  c.udt_name,
  c.is_nullable,
  c.column_default,
  c.character_maximum_length,
  c.datetime_precision
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by c.table_name, c.ordinal_position;

-- ----------------------------------------------------------------------------
-- 2. Claves primarias, únicas, foráneas y restricciones CHECK
-- ----------------------------------------------------------------------------
select
  t.relname as table_name,
  c.conname as constraint_name,
  case c.contype
    when 'p' then 'PRIMARY KEY'
    when 'u' then 'UNIQUE'
    when 'f' then 'FOREIGN KEY'
    when 'c' then 'CHECK'
    when 'x' then 'EXCLUDE'
    else c.contype::text
  end as constraint_type,
  pg_get_constraintdef(c.oid) as definition
from pg_constraint c
join pg_class t on t.oid = c.conrelid
join pg_namespace n on n.oid = t.relnamespace
where n.nspname = 'public'
  and t.relname in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by t.relname, c.contype, c.conname;

-- ----------------------------------------------------------------------------
-- 3. Índices declarados
-- ----------------------------------------------------------------------------
select
  schemaname,
  tablename,
  indexname,
  indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by tablename, indexname;

-- ----------------------------------------------------------------------------
-- 4. Row Level Security: activación y forzado
-- ----------------------------------------------------------------------------
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by c.relname;

-- ----------------------------------------------------------------------------
-- 5. Políticas RLS declaradas
-- ----------------------------------------------------------------------------
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual as using_expression,
  with_check as with_check_expression
from pg_policies
where schemaname = 'public'
  and tablename in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by tablename, policyname;

-- ----------------------------------------------------------------------------
-- 6. Permisos de tabla por rol
-- ----------------------------------------------------------------------------
select
  table_schema,
  table_name,
  grantee,
  privilege_type,
  is_grantable
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by table_name, grantee, privilege_type;

-- ----------------------------------------------------------------------------
-- 7. Permisos de secuencia (relevante para columnas identity/serial)
-- ----------------------------------------------------------------------------
select
  table_schema,
  table_name,
  column_name,
  privilege_type,
  grantee
from information_schema.column_privileges
where table_schema = 'public'
  and table_name in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
  and privilege_type in ('INSERT', 'UPDATE', 'USAGE')
order by table_name, column_name, grantee;

-- ----------------------------------------------------------------------------
-- 8. Disparadores declarados
-- ----------------------------------------------------------------------------
select
  event_object_schema as schema_name,
  event_object_table as table_name,
  trigger_name,
  event_manipulation,
  action_timing,
  action_statement
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
order by table_name, trigger_name;

-- ----------------------------------------------------------------------------
-- 9. Comentarios de tabla y columna (si existen)
-- ----------------------------------------------------------------------------
select
  c.relname as table_name,
  a.attname as column_name,
  col_description(c.oid, a.attnum) as column_comment
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
where n.nspname = 'public'
  and c.relname in (
    'demo_race_editions',
    'demo_authorities',
    'demo_permits',
    'demo_documents',
    'demo_tasks',
    'demo_communications',
    'demo_audit_events'
  )
  and col_description(c.oid, a.attnum) is not null
order by c.relname, a.attnum;
