# Camino de Dragones · Panel de permisos

Panel web en español para gestionar expedientes administrativos y permisos de
eventos. La aplicación requiere elegir la fuente de datos explícitamente y
puede leer el proyecto Supabase configurado en el entorno local.

## Stack

- Next.js 15 (App Router) y React 19
- TypeScript estricto
- Tailwind CSS 4
- Supabase JS/SSR, con adaptador de servidor para las tablas existentes

## Ejecutar

Requiere Node.js 20.9 o superior.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre http://localhost:3000.

### Scripts

```bash
npm run dev     # servidor de desarrollo
npm run build   # compilación de producción
npm run start   # servidor de producción
npm run lint    # ESLint
npm run typecheck # TypeScript
npm test        # pruebas de contrato con Vitest
npm run demo:inbound # simula el webhook de n8n con un correo ficticio
```

## Módulos

| Ruta | Contenido |
| --- | --- |
| `/` | Inicio, métricas, agenda y actividad reciente |
| `/expedientes` | Listado con búsqueda y filtros |
| `/expedientes/[codigo]` | Ficha del expediente |
| `/calendario` | Reuniones editables, vistas mensual/semanal/diaria, plazos y tareas |
| `/documentacion` | Documentos del proyecto (Markdown y descargas), documentos y checklist por expediente |
| `/documentacion/proyecto/[slug]` | Lectura de un documento del proyecto |
| `/estrategia` | To-do de la estrategia de permisos 2027: tareas generales y municipios |
| `/comunicaciones` | Bandeja de entrada, revisión, asociación y borradores locales |
| `/github` | Integración preparada, no conectada |
| `/automatizaciones` | Flujos n8n propuestos, sin ejecución |
| `/auditoria` | Eventos demo, filtros y exportación CSV local |

## Documentos del proyecto y estrategia 2027

- Los documentos de la carrera viven en `content/documentacion/` (no en
  `docs/`, que es la documentación técnica). Cada `.md` aparece en
  `/documentacion`; el resto de archivos (`.docx`, `.pdf`…) se ofrecen para
  descargar.
- El to-do de `/estrategia` parte de `content/estrategia-2027.json` y guarda el
  progreso en `.data/estrategia-2027.json` (ignorado por Git). No usa Supabase.

Detalle y cómo añadir documentos: [`docs/DOCUMENTOS_Y_ESTRATEGIA.md`](docs/DOCUMENTOS_Y_ESTRATEGIA.md).

## Arquitectura

```text
src/
  app/
    (panel)/          rutas y layout del panel
    layout.tsx        layout raíz
  components/
    layout/           sidebar, topbar y navegación
    modules/          vistas interactivas por módulo
    ui/               componentes reutilizables
  lib/
    demo-data.ts      datos ficticios
    repository/       interfaz + demo persistente + adaptador Supabase
    supabase/         clientes de navegador y servidor
    utils/            fechas, estados y utilidades
  services/           lógica de negocio y acceso a datos por dominio
  types/              tipos compartidos
```

Las páginas no acceden a los datos directamente. Llaman a `services`, que
dependen de `DataRepository`. El origen se configura con `DATA_SOURCE=supabase`
o `DATA_SOURCE=demo`; si falta la variable, la aplicación se detiene en vez de
mostrar datos ficticios por defecto. El repositorio demo queda para desarrollo
explícito y pruebas.

## Supabase

El proyecto Supabase local está configurado. Se comprobó lectura de las siete
tablas del esquema; no se ha aplicado ninguna migración ni se han borrado o
modificado filas en la base. El inventario actual contiene registros de prueba
marcados como `DEMO-*`; su limpieza queda pendiente de confirmación.

- `DATA_SOURCE` debe establecerse explícitamente; el ejemplo selecciona
  Supabase.
- `src/lib/supabase/client.ts` crea un cliente de navegador solo si existen las
  variables públicas.
- `src/lib/supabase/server.ts` prepara la sesión por cookies en servidor.
- `src/lib/repository/supabase-repository.ts` implementa lecturas de las siete
  tablas, sin escrituras, con validación Zod de cada fila.
- La clave privada se lee de `SUPABASE_SERVER_KEY`, solo en servidor.
- Las escrituras de calendario y bandeja de entrada dependen de la migración
  propuesta en `docs/sql/2026-12-14-calendar-and-inbox.sql`, todavía no aplicada.

Antes de conectar:

1. Usar un proyecto de pruebas independiente.
2. Definir tablas y políticas RLS por tabla.
3. Configurar autenticación de servidor.
4. Revisar el acceso a datos con el rol anónimo.
5. No ejecutar migraciones sin revisión previa.

Guía detallada: [`docs/SUPABASE_INTEGRATION.md`](docs/SUPABASE_INTEGRATION.md). Incluye el esquema real, la correspondencia con los tipos, las variables de servidor, la validación y las limitaciones conocidas.

Auditoría pendiente del esquema: [`docs/SCHEMA_AUDIT.md`](docs/SCHEMA_AUDIT.md) y script de solo lectura [`docs/sql/schema-audit.sql`](docs/sql/schema-audit.sql).

Calendario y bandeja de entrada: [`docs/CALENDARIO_Y_BANDEJA.md`](docs/CALENDARIO_Y_BANDEJA.md). Incluye el flujo de n8n, el webhook, la seguridad, la migración pendiente y la prueba de aceptación.

### Seguridad

- La clave pública `anon`/`publishable` solo se usa en navegador para autenticación.
- La clave privada de servidor vive en `SUPABASE_SERVER_KEY`, nunca en una
  variable `NEXT_PUBLIC_`.
- El código rechaza claves `sb_secret_` o `service_role` en variables
  `NEXT_PUBLIC_` y rechaza una clave publishable como clave de servidor.
- Nunca se debe incluir una clave de servidor en el bundle del navegador.
- Las acciones de escritura y los envíos se habilitarán con autenticación,
  autorización y aprobación humana.

## Estado actual de integraciones

- **Supabase:** conexión de servidor configurada y lectura verificada en las
  siete tablas actuales. Se eliminaron los 140 registros ficticios aprobados;
  las siete tablas quedaron vacías en la verificación posterior. No se ha
  aplicado la migración propuesta ni probado escrituras nuevas.
- **Gmail:** no hay credencial OAuth conectada. El workflow de n8n permanece
  inactivo y ahora filtra por la etiqueta `CAMINO_DRAGONES_REVISAR` además de
  mensajes sin leer. No crea borradores en Gmail ni envía respuestas todavía.
- **n8n:** el endpoint configurado no respondió a `/healthz` en la última
  comprobación; el daemon Docker de OrbStack tampoco estaba disponible.
- **GitHub:** no hay repositorio configurado ni credencial de servidor; no se
  han creado ramas ni pull requests desde el panel.
- **Gemini:** se ha añadido una acción manual para redactar una propuesta desde
  un correo entrante. Solo se llama al pulsar el botón; no hay procesamiento
  automático ni envío de respuestas. La clave `GEMINI_API_KEY` y el servicio
  aún no están verificados. El cuerpo del mensaje seleccionado se transmite a
  Google Gemini al solicitar la propuesta.

No publiques el panel con la clave administrativa de Supabase sin autenticación
de usuario y revisión de permisos. La clave vive en el servidor; el modo local
no sustituye esas protecciones.
