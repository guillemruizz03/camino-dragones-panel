# Auditoría del esquema Supabase

Proyecto: `camino-permisos-dev` (región `eu-west-1`).

Estado: **auditoría preparada, pendiente de ejecutar contra la base real**.

---

## 1. Qué se ha podido comprobar

| Comprobación | Estado | Fuente |
| --- | --- | --- |
| Nombres de las siete tablas | Confirmado | `information_schema` aportado por el usuario |
| Nombres de todas las columnas | Confirmado | `information_schema` aportado por el usuario |
| RLS habilitado | Confirmado | Documentación del proyecto |
| Ausencia de políticas públicas | Confirmado | Documentación del proyecto |
| Tipos exactos de columna | Parcial | Solo nombres; falta `data_type`/`udt_name` |
| Nulabilidad | **No verificado** | — |
| Valores por defecto | **No verificado** | — |
| Claves primarias y únicas | **No verificado** | — |
| Claves foráneas | **No verificado** | — |
| Restricciones CHECK | **No verificado** | — |
| Índices | **No verificado** | — |
| Políticas en `pg_policies` | **No verificado** | — |
| Permisos efectivos por rol | **No verificado** | — |
| Disparadores | **No verificado** | — |

En este entorno no hay credenciales de Supabase, ni CLI, ni conexión de red al
proyecto. Por eso la comprobación en vivo **no se ha ejecutado**. No se ha
inventado ningún resultado.

## 2. Cómo cerrar la auditoría

1. Abrir el SQL Editor del proyecto de pruebas con una cuenta de solo lectura.
2. Ejecutar [`docs/sql/schema-audit.sql`](sql/schema-audit.sql). Contiene
   únicamente `SELECT` sobre catálogos del sistema.
3. Guardar la salida en `docs/SCHEMA_AUDIT_RESULTS.md`.
4. Comparar cada resultado con la tabla de la sección 3.
5. Actualizar `src/types/database.ts` y los esquemas Zod solo con datos
   confirmados.

No ejecutar DDL, `ALTER`, `GRANT`, migraciones ni cambios de políticas.

## 3. Diferencias entre el esquema real y los tipos TypeScript

Los tipos de fila viven en `src/types/database.ts` y los esquemas de validación
en `src/lib/repository/supabase/schemas.ts`.

| Columna | Tipo TS actual | Supuesto | Riesgo si el supuesto es falso |
| --- | --- | --- | --- |
| `id` (7 tablas) | `string` no vacío | Texto o UUID como cadena | Ninguno relevante: ambos llegan como `string` |
| `year` | `number \| null` | Entero | Fila rechazada si la columna fuese texto |
| `status`, `channel`, `direction`, `document_type`, `entity_type`, `event_type` | `string \| null` | Texto libre | Ninguno; no se usan enums |
| `created_at` | `string` obligatorio | `timestamptz NOT NULL` | Fila rechazada si admite `NULL` |
| `updated_at`, `due_date`, `submitted_at`, `due_at`, `valid_until` | `string \| null` | Fecha ISO o `NULL` | Fila rechazada si el formato no es ISO |
| `verified`, `approved_by_human`, `requires_human_approval` | `boolean \| null` | Booleano | Fila rechazada si fuese texto |
| `details` | JSON serializable o `null` | `jsonb` | Fila rechazada si no es JSON |
| `*_id` relacionales | `string \| null` | Referencia lógica | Ninguno: no se asumen claves foráneas |

Decisiones deliberadas:

- Las fechas se aceptan como `YYYY-MM-DD` o ISO 8601 completo porque no se ha
  confirmado si cada columna es `date` o `timestamptz`.
- Los tipos son estrictos con las columnas seleccionadas (`.strict()`): una
  columna extra indica que la consulta y el esquema se han desincronizado.
- `created_at` se exige no nulo. Si la base real admite `NULL`, las consultas
  fallarán de forma controlada y habrá que decidir el valor de presentación.

## 4. Consultas incluidas

| Bloque | Qué responde |
| --- | --- |
| 1 | Columnas, tipo, longitud, precisión, nulabilidad y valor por defecto |
| 2 | Clave primaria, únicas, foráneas y CHECK |
| 3 | Índices y su definición |
| 4 | RLS activo y forzado |
| 5 | Políticas, roles y expresiones `USING` / `WITH CHECK` |
| 6 | Permisos de tabla por rol |
| 7 | Permisos de columna relevantes para escritura |
| 8 | Disparadores |
| 9 | Comentarios de columna |

El script no consulta filas ni datos personales.

## 4 bis. Tabla propuesta, no existente

`demo_calendar_events` **no forma parte del esquema actual**. La propuesta está
en [`docs/sql/2026-12-14-calendar-and-inbox.sql`](sql/2026-12-14-calendar-and-inbox.sql)
y no se ha ejecutado. Hasta su aprobación, el calendario escribe solo en el
almacén demo y el adaptador Supabase devuelve una lista vacía de reuniones.

## 5. Consecuencias para la aplicación

Hasta cerrar la auditoría:

- El modo demo sigue siendo el predeterminado.
- El adaptador Supabase no se ha ejecutado contra la base real.
- Las relaciones `edition_id`, `authority_id` y `permit_id` se resuelven en
  memoria, sin asumir integridad referencial.
- Cualquier fila que no cumpla los tipos declarados lanza
  `RowValidationError` con tabla, fila y campo, sin incluir el valor recibido.
- La interfaz muestra **«No disponible»** en los campos que no existen en la
  base de datos, en lugar de valores inventados.
