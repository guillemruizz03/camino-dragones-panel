# Documentos del proyecto y to-do de la estrategia 2027

Dos funciones que no dependen de `DATA_SOURCE` ni de Supabase: leen y escriben
archivos locales del panel.

## 1. Documentos del proyecto (`/documentacion`)

Carpeta: `content/documentacion/`.

- Cada archivo `.md` es un documento. Su título es el primer encabezado `# `.
- El orden es el del nombre de archivo, por eso llevan prefijo `01-`, `02-`…
- Cualquier otro archivo (`.docx`, `.pdf`, `.xlsx`…) aparece como descarga.
- Los enlaces relativos dentro de un `.md` (`otro.md`, `archivo.docx`) se
  convierten en enlaces del panel.
- Se admite HTML dentro del Markdown (las tablas que vienen del Word). Pasa por
  `rehype-sanitize`, así que no se ejecutan scripts ni estilos incrustados.

### Añadir un documento

1. Copia el archivo a `content/documentacion/`, por ejemplo
   `05-reunion-servei-catala-de-transit.md`.
2. Empieza el archivo con `# Título del documento`.
3. Recarga `/documentacion`. No hace falta reiniciar `npm run dev`.

Para que lo vean otros equipos, súbelo a Git como cualquier cambio.

Código: `src/lib/project-docs/reader.ts` (lectura y seguridad de rutas),
`src/services/documentacion-proyecto.ts`, la sección
`src/components/modules/documentacion/project-documents.tsx`, la página
`src/app/(panel)/documentacion/proyecto/[slug]/page.tsx` y la descarga
`src/app/(panel)/documentacion/archivos/[nombre]/route.ts`, que solo sirve
archivos que existen en la carpeta.

## 2. To-do de la estrategia 2027 (`/estrategia`)

- **Punto de partida:** `content/estrategia-2027.json` (versionado). Tareas
  generales, pasos por grupo y `objetivoInstancias: 46`. Sin fechas. La lista de
  municipios está vacía hasta tener la ruta de 2026 y la de 2027.
- **Progreso:** `.data/estrategia-2027.json`, ignorado por Git. Se crea con el
  primer cambio. Se puede cambiar con `ESTRATEGIA_STORE_PATH`. Para empezar de
  cero, borra ese archivo.

Reglas:

- Orden: `Nuevo 2027`, luego `Repetido`, al final `Solo 2026`.
- Instancias presentadas: municipios que no son `Solo 2026` con el paso
  `justificante` marcado, sobre `objetivoInstancias`.
- En municipios de tipo `Paso`, el paso `instancia` se indica como instancia de
  comunicación.

Formato del JSON: esquema Zod en `src/lib/validation/estrategia.ts`.

Arquitectura, igual que el resto del panel pero con un repositorio propio para
no tocar `DataRepository`:

```text
página /estrategia ─► services/estrategia.ts ─► lib/estrategia/store.ts (EstrategiaRepository)
                                     └─► lib/estrategia/logic.ts (reglas puras)
API: GET /api/estrategia
     PATCH /api/estrategia/tareas/[id]        { estado?, nota? }
     POST /api/estrategia/municipios          { nombre, grupo, tipo?, provincia? }
     PATCH /api/estrategia/municipios/[id]    { campos…, paso?: { id, hecho } }
     DELETE /api/estrategia/municipios/[id]
```

Más adelante se puede añadir una implementación de `EstrategiaRepository` sobre
Supabase. Su migración iría a `docs/sql/` y no se aplica sin aprobación.

Pruebas: `tests/estrategia.test.ts` y `tests/documentacion-proyecto.test.ts`.
