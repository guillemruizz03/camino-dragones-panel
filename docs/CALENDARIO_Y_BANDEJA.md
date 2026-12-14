# Calendario operativo y bandeja de entrada

Estado: **implementado en modo demo**. La persistencia en Supabase está
preparada como migración, pero **no se ha ejecutado**.

Documentos relacionados:

- [`docs/sql/2026-12-14-calendar-and-inbox.sql`](sql/2026-12-14-calendar-and-inbox.sql):
  propuesta de tabla de reuniones y columnas de bandeja de entrada.
- [`docs/n8n/gmail-to-panel.json`](n8n/gmail-to-panel.json): flujo importable
  de n8n.
- [`docs/SUPABASE_INTEGRATION.md`](SUPABASE_INTEGRATION.md): integración base.

---

## 1. Calendario editable

Ruta: `/calendario`.

Funciones disponibles en modo demo:

- Crear, editar y cancelar reuniones.
- Cambiar fecha, hora de inicio y hora de fin.
- Vistas mensual, semanal y diaria.
- Reuniones, tareas y vencimientos en el mismo calendario.
- Asociación opcional a organismo y expediente.
- Descripción, ubicación o enlace, participantes y notas.
- Panel de próximas alertas de 7 días.
- Enlace directo desde una notificación con `?reunion=<id>`.

Persistencia:

- Las reuniones se guardan en `.data/demo-store.json`.
- El archivo se crea al primer cambio y está excluido de Git.
- Cada alta, edición o cancelación registra un evento de auditoría con
  categoría `Calendario`.
- En `DATA_SOURCE=supabase` la lectura devuelve una lista vacía hasta que se
  apruebe la migración; las escrituras responden con un error controlado.

Validación de servidor:

- Título obligatorio.
- Fecha y horas en formato ISO local.
- Fin posterior al inicio.
- Campos desconocidos rechazados.
- Los mensajes de error no incluyen los valores enviados.

---

## 2. Ingesta de correo desde n8n

Punto de entrada:

```text
POST /api/inbound/communications
Authorization: Bearer <INBOUND_WEBHOOK_TOKEN>
Content-Type: application/json
```

Cuerpo esperado:

```json
{
  "externalRef": "id-del-mensaje-de-gmail",
  "subject": "Asunto",
  "body": "Texto normalizado",
  "fromName": "Organismo de prueba",
  "fromEmail": "organismo@example.test",
  "receivedAt": "2026-12-14T09:30:00.000Z",
  "webLink": "https://mail.google.com/mail/u/0/#inbox/...",
  "gmailThreadId": "thread-id",
  "mailboxId": "personal",
  "permitCode": "DEMO-2027-001"
}
```

Reglas:

- `externalRef` y `subject` son obligatorios.
- `externalRef` evita duplicados: si ya existe, responde `200` con
  `duplicate: true` y no crea otro registro.
- `permitCode` es opcional y solo se usa si el flujo ya lo conoce. El panel no
  inventa organismos ni expedientes.
- `mailboxId` puede ser `personal` o `corporate`; permite separar las dos
  bandejas. Si falta, la entrada actual se asigna a la cuenta personal.
- La pertenencia de la bandeja se guarda en los metadatos de comunicación de
  `demo_audit_events`; no requiere añadir columnas ni ejecutar una migración.
- El endpoint exige `INBOUND_WEBHOOK_TOKEN`. Sin la variable responde `503`.
- No se registra ni se devuelve el token.
- No se envían correos ni se ejecutan automatizaciones.

### Configurar n8n

1. Crear en Gmail la etiqueta `CAMINO_DRAGONES_REVISAR` y asignarla solo a los
   mensajes que se quieran procesar. El flujo importado queda filtrado por esa
   etiqueta y por `is:unread`; no lee la bandeja completa.
2. Importar `docs/n8n/gmail-to-panel.json` en n8n.
3. Crear una credencial OAuth2 de Gmail para la cuenta personal elegida y
   asignarla al nodo **Gmail Trigger**. Mantener el flujo inactivo hasta haber
   validado la cuenta y la etiqueta.
   El flujo personal asigna `mailboxId: "personal"`. Cuando exista la cuenta
   corporativa, se conectará con su propia credencial y enviará
   `mailboxId: "corporate"` para que entre en la otra bandeja.
4. Definir en el entorno de n8n:

   ```bash
   CAMINO_INBOUND_TOKEN=<el mismo valor que INBOUND_WEBHOOK_TOKEN>
   ```

5. Ajustar la URL del nodo **Registrar en el panel**:
   - n8n en Docker y panel en el equipo: `http://host.docker.internal:3000/api/inbound/communications`.
   - n8n en otra máquina: URL accesible del panel.
   - Producción: URL HTTPS del panel.
6. Si n8n bloquea el acceso a `$env`, sustituir la cabecera por una
   credencial **Header Auth** con nombre `Authorization` y valor
   `Bearer <token>`.
7. Probar primero con un único mensaje marcado con la etiqueta. No activar el
   flujo hasta confirmar que se procesa el remitente y el mensaje previstos.

El workflow usa `is:unread` como filtro de Gmail. El trigger marca el mensaje
como leído según la configuración de n8n. No se crea ninguna incidencia de
GitHub ni se responde automáticamente.

### Probar sin Gmail

Con el servidor de desarrollo arrancado y el token definido:

```bash
INBOUND_WEBHOOK_TOKEN=... npm run demo:inbound
```

El script envía un correo ficticio, imprime la referencia externa y permite
comprobar la bandeja de entrada, la notificación y la asociación manual.

---

## 3. Bandeja de entrada

Ruta: `/comunicaciones`.

La parte superior muestra dos bandejas seleccionables: Gmail personal y Gmail
corporativo. Las direcciones se leen de `GMAIL_PERSONAL_ADDRESS` y
`GMAIL_CORPORATE_ADDRESS`; la segunda queda como pendiente hasta que exista y
se autorice su credencial en n8n. Cada entrada conserva su `mailboxId` en los
metadatos existentes y se cuenta en la bandeja correspondiente.

Incluye:

- Remitente, asunto, fecha de recepción y cuerpo.
- Organismo identificado solo si existe; si no, «No identificado».
- Expediente relacionado o «Sin expediente asignado».
- Estado de revisión: pendiente o revisada.
- Filtros por estado de revisión y búsqueda por remitente, asunto, cuerpo,
  expediente o referencia externa.
- Acceso al mensaje original de Gmail cuando `webLink` está disponible.
- Asociación manual y desasociación de expediente.
- Registro de auditoría al revisar o asociar.
- Borrador interno local, sin envío.

En modo Supabase, sin las columnas propuestas, la bandeja muestra
«No disponible» en los campos que no existen y no inventa estados.

---

## 4. Notificaciones

Componente: campana del encabezado.

- Sondeo cada 15 segundos contra `GET /api/notifications`.
- La bandeja de entrada refresca los datos del servidor cada 20 segundos.
- Sin Supabase Realtime: el sondeo es la opción más simple y estable para el
  volumen actual.
- Avisos calculados desde datos reales:
  - correo nuevo o comunicación pendiente de revisión;
  - reunión en los próximos 7 días;
  - vencimiento en los próximos 15 días;
  - tarea pendiente en los próximos 7 días;
  - tarea que requiere aprobación humana.
- Los identificadores vistos se guardan en `localStorage` para no repetir el
  aviso al recargar.
- Al abrir la campana se marca la lista como leída en la sesión.
- El primer sondeo no genera una avalancha de avisos antiguos.

---

## 5. Seguridad

- `INBOUND_WEBHOOK_TOKEN` es una variable de servidor. Nunca lleva prefijo
  `NEXT_PUBLIC_`.
- La clave de Supabase sigue viviendo en `SUPABASE_SERVER_KEY`.
- No se ha añadido ninguna credencial al navegador.
- El webhook compara tokens con `timingSafeEqual`.
- No hay envío de correos, creación de incidencias, subidas ni ejecuciones de
  n8n desde el panel.
- Las acciones externas siguen requiriendo aprobación humana.
- Los datos de prueba son ficticios.
- Las escrituras en Supabase no están activas: dependen de la migración y de
  la autenticación.

---

## 6. Migración pendiente

Archivo: `docs/sql/2026-12-14-calendar-and-inbox.sql`.

Incluye:

1. `demo_calendar_events` con claves, CHECK de estado y de rango, índices,
   RLS activo y sin políticas.
2. Columnas de bandeja de entrada en `demo_communications`:
   `from_name`, `from_email`, `received_at`, `web_link`, `gmail_thread_id`,
   `review_status`, `reviewed_at`, `authority_id`.
3. Índice único parcial sobre `external_ref` para deduplicar.

Antes de ejecutarla:

1. Confirmar el tipo real de los identificadores con `docs/sql/schema-audit.sql`.
2. Comprobar duplicados de `external_ref` (la consulta está comentada en el
   archivo).
3. Revisar RLS y permisos.
4. Aprobarla de forma explícita.

No se ha ejecutado DDL, DML ni cambios de permisos en Supabase.

---

## 7. Prueba de aceptación local

1. `npm run dev`.
2. Abrir `/calendario` y crear una reunión para el **14 de diciembre de 2026 a
   las 09:30**, con fin a las 10:30.
3. Comprobar que aparece en la vista mensual, semanal y diaria.
4. Editarla, cambiar la hora y guardar. Recargar y verificar que se conserva.
5. Definir `INBOUND_WEBHOOK_TOKEN` en `.env.local` y reiniciar el servidor.
6. Ejecutar `npm run demo:inbound` (o enviar un correo real desde Gmail con el
   workflow de n8n activo).
7. Abrir `/comunicaciones`: el mensaje aparece como pendiente.
8. La campana muestra una notificación y un aviso en pantalla.
9. Abrir el mensaje, seleccionar un expediente y pulsar **Asociar**.
10. Recargar y comprobar que la asociación y el estado de revisión persisten.
11. Revisar `/auditoria`: aparecen los eventos de reunión, correo, revisión y
    asociación.

---

## 8. Limitaciones actuales

- La integración real con Gmail requiere credenciales OAuth2 en n8n, que no
  están disponibles en este entorno.
- El modo Supabase no escribe: la migración sigue pendiente de aprobación.
- El sondeo cada 15 segundos puede tardar hasta ese intervalo en mostrar un
  correo nuevo.
- No hay autenticación de usuarios ni roles.
- No hay sincronización bidireccional con Google Calendar.
- No se envían invitaciones ni correos.
