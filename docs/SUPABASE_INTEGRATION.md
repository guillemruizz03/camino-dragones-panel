# Integración con Supabase

Estado: **preparada, no activa**. El modo por defecto sigue siendo `demo`.

Proyecto de referencia: `camino-permisos-dev`, región `eu-west-1`.

Documentos relacionados:

- [`docs/SCHEMA_AUDIT.md`](SCHEMA_AUDIT.md): qué está verificado y qué falta.
- [`docs/sql/schema-audit.sql`](sql/schema-audit.sql): consultas de solo lectura.

---

## 1. Esquema real

Columnas confirmadas en `information_schema` el 13 de diciembre de 2026.

### `demo_race_editions`

`id`, `name`, `year`, `status`, `notes`, `created_at`

### `demo_authorities`

`id`, `name`, `jurisdiction`, `website_url`, `notes`, `created_at`

### `demo_permits`

`id`, `edition_id`, `authority_id`, `title`, `reference_code`, `status`, `due_date`, `submitted_at`, `source_type`, `source_ref`, `notes`, `created_at`, `updated_at`

### `demo_documents`

`id`, `permit_id`, `title`, `document_type`, `version_label`, `source_type`, `source_url`, `verified`, `valid_until`, `notes`, `created_at`

### `demo_tasks`

`id`, `permit_id`, `title`, `assigned_agent`, `status`, `due_at`, `requires_human_approval`, `created_at`

### `demo_communications`

`id`, `permit_id`, `channel`, `direction`, `subject`, `body`, `external_ref`, `approved_by_human`, `created_at`

### `demo_audit_events`

`id`, `entity_type`, `entity_id`, `event_type`, `actor`, `details` (jsonb), `created_at`

**No verificado todavía:** tipos exactos, nulabilidad, valores por defecto,
claves primarias, claves foráneas, CHECK, índices, disparadores y políticas en
`pg_policies`. Ver `docs/SCHEMA_AUDIT.md`.

---

## 2. Arquitectura de conexión

```text
Página (Server Component)
        │
        ▼
Servicio de dominio (server-only)
        │
        ▼
DataRepository (interfaz común)
   ├── createDemoRepository()      → datos ficticios locales
   └── createSupabaseRepository()  → Supabase, solo lectura
                │
                ▼
        getSupabaseAdminClient()
        clave privada de servidor
                │
                ▼
        Supabase (RLS activo)
```

Puntos clave:

- **Ningún componente cliente importa servicios ni repositorios.**
- El repositorio Supabase se ejecuta solo en servidor.
- Las relaciones se resuelven en memoria por `edition_id`, `authority_id` y
  `permit_id`. No se usan joins incrustados porque no se han verificado las
  claves foráneas.
- No hay escrituras, migraciones, envíos ni automatizaciones.
- Cada fila se valida con Zod antes de convertirse en modelo de interfaz.

---

## 3. Variables de entorno

```bash
# Fuente de datos: demo (por defecto) | supabase
DATA_SOURCE=demo

# Públicas: solo para una futura autenticación en navegador.
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY

# Exclusivas de servidor.
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVER_KEY=YOUR_SERVER_KEY

# Webhook de n8n: solo servidor, nunca NEXT_PUBLIC_.
# Descomentar solo con un token propio y largo.
# INBOUND_WEBHOOK_TOKEN=REPLACE_WITH_LONG_RANDOM_TOKEN

# Almacén local del modo demo (opcional).
DEMO_STORE_PATH=.data/demo-store.json
```

### Claves públicas frente a privadas

| Clave | Dónde vive | Uso permitido |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Navegador | Autenticación futura; nunca datos sensibles sin RLS |
| `SUPABASE_SERVER_KEY` | Solo servidor | Lecturas del repositorio; nunca en `NEXT_PUBLIC_` |
| `service_role` / `sb_secret_` | Solo servidor | Solo si se asume el riesgo de saltar RLS; no es la opción recomendada |

Reglas:

- Ninguna clave privada puede llevar el prefijo `NEXT_PUBLIC_`.
- `src/lib/supabase/admin.ts` rechaza el uso de variables públicas para la clave
  de servidor y rechaza una clave publishable como clave de servidor.
- El cliente de navegador existente no se usa para leer datos.
- No se registran claves en logs ni en errores.

---

## 4. Cómo activar el modo Supabase

1. Copia `.env.example` a `.env.local`.
2. Rellena `SUPABASE_URL` y `SUPABASE_SERVER_KEY` con una credencial privada del
   proyecto de pruebas.
3. Cambia `DATA_SOURCE=supabase`.
4. Arranca con `npm run dev`.

El layout del panel declara `dynamic = 'force-dynamic'`, de modo que las páginas
no se generan con datos congelados en el build. Aun así, **el modo Supabase se
considera de prueba**: no hay autenticación ni roles todavía.

### Cómo volver al modo demo

1. Cambia `DATA_SOURCE=demo` (o elimina la variable).
2. Reinicia el servidor de desarrollo.
3. Comprueba que los tres expedientes ficticios `DEMO-2027-001/002/003` vuelven
   a aparecer.

No es necesario borrar `.env.local` para volver a demo, pero se recomienda no
dejar credenciales en un equipo compartido.

---

## 5. Operaciones implementadas

| Operación | Estado | Notas |
| --- | --- | --- |
| Leer ediciones | Implementada | `demo_race_editions` |
| Leer organismos | Implementada | `demo_authorities` |
| Leer expedientes | Implementada | `demo_permits`, con organismo y edición resueltos |
| Leer un expediente por `reference_code` | Implementada | Usada por la ficha |
| Leer documentos | Implementada | `demo_documents` |
| Leer tareas | Implementada | `demo_tasks` |
| Leer comunicaciones | Implementada | `demo_communications` |
| Leer auditoría | Implementada | `demo_audit_events`; resuelve código de expediente cuando aplica |
| Validar filas con Zod | Implementada | Las siete tablas, antes de mapear |
| Leer reuniones | Pendiente de migración | `demo_calendar_events` propuesta; hoy devuelve lista vacía |
| Crear, editar o cancelar reuniones | Solo demo | Requiere aplicar la migración y habilitar escrituras |
| Ingesta de correo desde n8n | Solo demo | Requiere columnas de bandeja y deduplicación en Supabase |
| Revisar o asociar comunicaciones | Solo demo | Requiere `review_status`, `reviewed_at` y `authority_id` |
| Leer plantillas | No disponible | No existe tabla; devuelve lista vacía |
| Leer integraciones | No disponible | No existe tabla; devuelve lista vacía |
| Leer automatizaciones | No disponible | No existe tabla; devuelve lista vacía |
| Crear, editar o borrar | No implementado | Requiere auth, roles y aprobación en servidor |
| Subir documentos | No implementado | Requiere Storage y revisión de seguridad |
| Enviar correos | No implementado | Gmail sigue desconectado |
| Crear incidencias o ramas | No implementado | GitHub sigue desconectado |
| Ejecutar n8n | No implementado | Sin webhooks ni credenciales |

---

## 6. Validación con Zod

Archivos:

- `src/lib/repository/supabase/schemas.ts`: esquemas de las siete tablas.
- `src/lib/repository/supabase/mappers.ts`: validación antes de convertir.

Reglas:

- Se valida la fila completa y se rechazan columnas desconocidas (`.strict()`).
- Los nulos solo se aceptan donde el tipo de fila los declara.
- Una fecha con formato no ISO hace fallar la validación.
- Los errores son `RowValidationError`, con tabla, índice de fila y campo.
- El mensaje **no incluye el valor recibido** ni datos de conexión.
- No se convierte un valor inválido en un valor aparentemente correcto.

Ejemplo de mensaje:

```text
Datos inválidos en demo_permits: fila 0 · due_date: se esperaba una fecha ISO válida.
Revisa el esquema real y los tipos antes de continuar.
```

---

## 7. Correspondencia entre tablas y modelos

| Tabla | Modelo de interfaz | Conversión |
| --- | --- | --- |
| `demo_race_editions` | `RaceEdition` | Directa |
| `demo_authorities` | `Authority` | Directa |
| `demo_permits` | `Permit` | `reference_code` → `code`, `due_date` → `deadlineISO`, `source_type` → `type`, `notes` → `summary` |
| `demo_documents` | `PermitDocument` | `title` → `name`, `document_type` → `category`, `verified` → `Validado`/`Pendiente`/`No disponible` |
| `demo_tasks` | `Task` | `due_at` → `dateISO`, `permit_id` → `code` |
| `demo_communications` | `Communication` | `body` → `summary`, `approved_by_human` → `Registrada`/`Borrador`/`No disponible` |
| `demo_audit_events` | `AuditEvent` | `event_type` → `action`, `entity_type` → `entity`, `details` → `detail` |

### Campos sin correspondencia en la base de datos

Estos campos existen en la interfaz pero **no** en el esquema real. El adaptador
los deja sin definir y la interfaz muestra **«No disponible»**. No se usan para
lógica de negocio.

| Campo | Comportamiento en modo Supabase |
| --- | --- |
| `Permit.owner` | «No disponible» |
| `Permit.progress` | «No disponible»; no se dibuja barra de progreso |
| `Permit.nextAction` | «No disponible» |
| `PermitDocument.required` | «Obligatoriedad no disponible» |
| `PermitDocument.owner` | «No disponible» |
| `Task.priority` | «No disponible» |
| `Communication.author` | «No disponible» |

Consecuencias visibles:

- El panel no calcula el porcentaje de documentación obligatoria si la fuente no
  declara obligatoriedad.
- El checklist por expediente muestra «No disponible» en ese caso.
- La ficha del expediente no inventa responsable, progreso ni siguiente acción.
- Las métricas que dependen de `required` o `priority` no se presentan como si
  fueran datos reales.

`Permit.municipality` no es un campo inventado: se resuelve desde
`demo_authorities.jurisdiction`. Si no hay organismo asociado, muestra
«No disponible».

---

## 8. Pruebas automatizadas

Ejecutar:

```bash
npm test
```

Cobertura actual (Vitest, sin red y sin credenciales):

- `tests/mappers.test.ts`: conversión de las siete tablas, relaciones,
  nulos, fechas, estados desconocidos, filas inválidas y columnas extra.
- `tests/demo-repository.test.ts`: contrato del repositorio demo, búsqueda por
  código, copias inmutables y colecciones.
- `tests/date.test.ts`: fechas con `Z`, offset y espacio; valores inválidos.
- `tests/fixtures/rows.ts`: filas ficticias, sin datos de producción.

Los tests no importan el cliente de servidor ni realizan peticiones de red.

---

## 9. Limitaciones conocidas

1. Sin autenticación ni roles: el modo Supabase solo debe usarse contra el
   proyecto de pruebas.
2. Sin políticas RLS nuevas: se depende de la credencial privada de servidor.
3. Sin paginación: se cargan colecciones completas; válido para el volumen demo,
   no para producción.
4. Sin pruebas de integración contra la base real: la validación es de contrato
   y compilación.
5. Sin claves foráneas verificadas: las relaciones son inferidas por nombre de
   columna.
6. Sin `created_at`/`updated_at` homogéneos en todos los modelos.
7. Sin tratamiento de zonas horarias en la base: las fechas se muestran en UTC.
8. Sin auditoría de `pg_policies`: pendiente de ejecutar el script SQL.
9. Las métricas del panel agrupan por los estados conocidos del modo demo
   («En preparación», «Pendiente de revisión», «En trámite»). Si la base real
   usa otros valores de texto, las cifras pueden no clasificar correctamente
   hasta acordar un catálogo de estados.
10. El calendario y la bandeja de entrada escriben solo en el almacén demo. La
    migración propuesta en `docs/sql/2026-12-14-calendar-and-inbox.sql` no se ha
    ejecutado y no hay escrituras Supabase activas.
11. Gmail se integra mediante n8n y el webhook `POST /api/inbound/communications`.
    Sin `INBOUND_WEBHOOK_TOKEN` el endpoint responde 503; las credenciales OAuth2
    viven en n8n, no en el panel.

---

## 10. Lista de comprobación antes de activar en producción

- [ ] Ejecutar `docs/sql/schema-audit.sql` y guardar el resultado.
- [ ] Confirmar nulabilidad, checks, índices y claves foráneas.
- [ ] Revisar `pg_policies` tabla por tabla.
- [ ] Ajustar tipos y esquemas Zod a los resultados reales.
- [ ] Implementar autenticación y roles.
- [ ] Implementar aprobación humana en servidor.
- [ ] Añadir paginación y filtros en servidor.
- [ ] Añadir pruebas de integración contra un proyecto de pruebas.
- [ ] Verificar que ninguna clave privada aparece en el bundle.
- [ ] Revisar la retención de datos y la normativa aplicable.
