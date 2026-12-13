# Camino de Dragones · Panel de permisos

Panel web en español para gestionar expedientes administrativos y permisos de
eventos. La versión actual funciona con **datos ficticios** en modo
demostración, pero el calendario y la bandeja de entrada ya son operativos:
permiten crear y editar reuniones, revisar correos y asociarlos a expedientes.

## Stack

- Next.js 15 (App Router) y React 19
- TypeScript estricto
- Tailwind CSS 4
- Supabase JS/SSR preparado, sin conexión activa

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
| `/documentacion` | Documentos y checklist por expediente |
| `/comunicaciones` | Bandeja de entrada, revisión, asociación y borradores locales |
| `/github` | Integración preparada, no conectada |
| `/automatizaciones` | Flujos n8n propuestos, sin ejecución |
| `/auditoria` | Eventos demo, filtros y exportación CSV local |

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
dependen de `DataRepository`. Hoy se inyecta `createDemoRepository`; el
adaptador de Supabase ocupa el mismo contrato sin reescribir las vistas.
El repositorio demo guarda reuniones, correos y auditoría en
`.data/demo-store.json` para que los cambios persistan entre rutas.

## Supabase

La conexión está preparada, pero **no activa**:

- `DATA_SOURCE=demo` es el valor por defecto.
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

## Límites de la demostración

- No hay conexión real con Supabase, Gmail, GitHub ni n8n desde el panel.
- La integración con Gmail se hace con n8n mediante el webhook documentado;
  requiere credenciales OAuth2 que no forman parte del repositorio.
- No se ejecutan migraciones ni se modifica ninguna base de datos.
- No se suben ni descargan archivos.
- No se envían correos ni se crean ramas o pull requests.
- No se usan servicios de pago ni APIs de IA.
- El borrador interno de comunicación solo existe en memoria y desaparece al
  recargar; las reuniones y los correos importados sí persisten en el almacén
  demo.
- La exportación CSV de auditoría se genera localmente en el navegador.

Todos los datos, organismos y referencias son ficticios.
