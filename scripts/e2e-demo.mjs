#!/usr/bin/env node
/**
 * Verificación E2E del panel en modo demo.
 *
 * Requisitos:
 *   - Servidor arrancado con DATA_SOURCE=demo, INBOUND_WEBHOOK_TOKEN definido
 *     y, preferiblemente, un DEMO_STORE_PATH aislado.
 *   - Ejecutar: PANEL_URL=http://localhost:3000 INBOUND_WEBHOOK_TOKEN=... \
 *       node scripts/e2e-demo.mjs
 *
 * No conecta con Supabase, Gmail ni n8n. No envía correos. Solo usa HTTP
 * contra el panel y, si se indica E2E_STORE_PATH, lee el almacén demo.
 */

import { readFileSync } from 'node:fs';

const baseUrl = (process.env.PANEL_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
const token = process.env.INBOUND_WEBHOOK_TOKEN;
const storePath = process.env.E2E_STORE_PATH;

if (!token) {
  console.error('Falta INBOUND_WEBHOOK_TOKEN.');
  process.exit(1);
}

const runId = Date.now().toString(36);
const results = [];

function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
}

async function http(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { status: response.status, text, body };
}

function jsonPost(path, payload, headers = {}) {
  return http(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
}

function jsonPatch(path, payload) {
  return http(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function readStore() {
  if (!storePath) return null;
  try {
    return JSON.parse(readFileSync(storePath, 'utf8'));
  } catch {
    return null;
  }
}

/** Ejecuta el nodo Code del workflow de n8n con un mensaje Gmail ficticio. */
function normalizeWithWorkflow(message) {
  const workflow = JSON.parse(
    readFileSync('docs/n8n/gmail-to-panel.json', 'utf8'),
  );
  const codeNode = workflow.nodes.find((node) => node.name === 'Normalizar correo');

  if (!codeNode) throw new Error('El workflow no tiene el nodo Normalizar correo.');

  const runner = new Function('$input', codeNode.parameters.jsCode);
  const output = runner({
    all: () => [{ json: message }],
    first: () => ({ json: message }),
  });
  return { workflow, normalized: output[0].json };
}

function base64url(value) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function fakeGmailMessage({ id, from, subject, body, dateISO }) {
  return {
    id,
    threadId: `thread-${id}`,
    internalDate: String(Date.parse(dateISO)),
    payload: {
      mimeType: 'multipart/alternative',
      headers: [
        { name: 'From', value: from },
        { name: 'Subject', value: subject },
        { name: 'Date', value: new Date(dateISO).toUTCString() },
      ],
      parts: [
        {
          mimeType: 'text/plain',
          body: { data: base64url(body) },
        },
      ],
    },
  };
}

async function main() {
  console.log(`Panel: ${baseUrl}`);
  console.log(`Ejecución: ${runId}\n`);

  // 1. Rutas principales
  for (const path of [
    '/',
    '/expedientes',
    '/expedientes/DEMO-2027-001',
    '/calendario',
    '/documentacion',
    '/comunicaciones',
    '/auditoria',
    '/automatizaciones',
    '/github',
    '/api/notifications',
  ]) {
    const result = await http(path);
    check(`GET ${path} responde 200`, result.status === 200, `status ${result.status}`);
  }
  const missing = await http('/expedientes/NO-EXISTE');
  check('Expediente inexistente responde 404', missing.status === 404, `status ${missing.status}`);

  const initialNotifications = await http('/api/notifications');
  const initialList = initialNotifications.body?.notifications ?? [];
  const initialKinds = new Set(initialList.map((item) => item.kind));
  check('Notificaciones: incluye vencimientos', initialKinds.has('Vencimiento'));

  // 2. Reunión: crear
  const meetingTitle = `Reunión E2E ${runId}`;
  const meetingPayload = {
    title: meetingTitle,
    authorityId: 'auth-demo-admin',
    permitId: 'permit-demo-001',
    description: 'Verificación E2E del calendario.',
    location: 'Sede ficticia',
    participants: 'Equipo de permisos',
    startsAt: '2026-12-14T09:30:00',
    endsAt: '2026-12-14T10:30:00',
    notes: 'Sin datos reales.',
    status: 'Programada',
  };

  const createdMeeting = await jsonPost('/api/meetings', meetingPayload);
  const meetingId = createdMeeting.body?.meeting?.id;
  check('Crear reunión responde 201', createdMeeting.status === 201, `status ${createdMeeting.status}`);
  check('La reunión devuelve id', typeof meetingId === 'string' && meetingId.length > 0);
  check(
    'La reunión resuelve organismo y expediente',
    createdMeeting.body?.meeting?.authorityName?.length > 0 &&
      createdMeeting.body?.meeting?.permitCode === 'DEMO-2027-001',
  );

  let calendar = await http('/calendario');
  check('Calendario mensual muestra la reunión', calendar.text.includes(meetingTitle));
  check('Calendario mensual muestra la hora 09:30', calendar.text.includes('09:30'));

  let notifications = await http('/api/notifications');
  check(
    'Notificación de reunión próxima',
    (notifications.body?.notifications ?? []).some(
      (item) => item.kind === 'Reunión' && item.href.includes(meetingId),
    ),
  );

  // 3. Reunión: editar
  const edited = await jsonPatch(`/api/meetings/${meetingId}`, {
    ...meetingPayload,
    startsAt: '2026-12-14T10:00:00',
    endsAt: '2026-12-14T11:00:00',
  });
  check('Editar reunión responde 200', edited.status === 200, `status ${edited.status}`);
  check('La reunión conserva la nueva hora', edited.body?.meeting?.startsAt === '2026-12-14T10:00:00');

  calendar = await http('/calendario');
  check('Calendario refleja la edición (10:00)', calendar.text.includes('10:00'));

  // 4. Reunión: validación y cancelación
  const invalidRange = await jsonPost('/api/meetings', {
    ...meetingPayload,
    title: `Inválida ${runId}`,
    startsAt: '2026-12-14T12:00:00',
    endsAt: '2026-12-14T11:00:00',
  });
  check('Reunión con fin anterior al inicio se rechaza', invalidRange.status === 400, `status ${invalidRange.status}`);

  const invalidExtra = await jsonPost('/api/meetings', {
    ...meetingPayload,
    title: `Extra ${runId}`,
    unexpected: true,
  });
  check('Reunión con campo desconocido se rechaza', invalidExtra.status === 400, `status ${invalidExtra.status}`);

  const cancelTarget = await jsonPost('/api/meetings', {
    ...meetingPayload,
    title: `Cancelable ${runId}`,
    startsAt: '2026-12-15T09:00:00',
    endsAt: '2026-12-15T10:00:00',
  });
  const cancelId = cancelTarget.body?.meeting?.id;
  const cancelled = await jsonPatch(`/api/meetings/${cancelId}`, {
    status: 'Cancelada',
  });
  check('Cancelar reunión responde 200', cancelled.status === 200, `status ${cancelled.status}`);
  check('La reunión queda cancelada', cancelled.body?.meeting?.status === 'Cancelada');

  notifications = await http('/api/notifications');
  check(
    'Una reunión cancelada no genera aviso',
    !(notifications.body?.notifications ?? []).some(
      (item) => item.href.includes(cancelId),
    ),
  );

  // 5. Ingesta usando el nodo real del workflow de n8n
  const gmailId = `e2e-gmail-${runId}@example.test`;
  const gmailSubject = `Requerimiento de documentación adicional ${runId}`;
  const gmailBody =
    'Buenos días:\n\nEl Ayuntamiento ficticio requiere aportar la memoria técnica ' +
    'del expediente DEMO-2027-001 antes del 22 de diciembre de 2026.\n\nUn saludo.';
  const message = fakeGmailMessage({
    id: gmailId,
    from: 'Ayuntamiento ficticio <permisos@ayto.example.test>',
    subject: gmailSubject,
    body: gmailBody,
    dateISO: '2026-12-13T10:00:00Z',
  });

  let normalized;
  let workflow;
  try {
    const output = normalizeWithWorkflow(message);
    normalized = output.normalized;
    workflow = output.workflow;
    check('Workflow n8n: normaliza el mensaje', normalized.externalRef === gmailId);
    check('Workflow n8n: separa nombre y correo', normalized.fromEmail === 'permisos@ayto.example.test' && normalized.fromName === 'Ayuntamiento ficticio');
    check('Workflow n8n: decodifica el cuerpo', normalized.body.includes('memoria técnica'));
  } catch (error) {
    check('Workflow n8n: normaliza el mensaje', false, error.message);
  }

  if (workflow) {
    const types = workflow.nodes.map((node) => node.type);
    check('Workflow n8n: sin nodo de envío de correo', !types.some((type) => /send/i.test(type)));
    check('Workflow n8n: sin nodos de GitHub', !types.some((type) => /github/i.test(type)));
    check(
      'Workflow n8n: un único nodo HTTP hacia el panel',
      types.filter((type) => type.includes('httpRequest')).length === 1,
    );
    check('Workflow n8n: inactivo por defecto', workflow.active === false);
  }

  const storeBefore = readStore();
  const inbound = await jsonPost('/api/inbound/communications', normalized, {
    Authorization: `Bearer ${token}`,
  });
  const communicationId = inbound.body?.id;
  check('Ingesta responde 201', inbound.status === 201, `status ${inbound.status}`);
  check('Ingesta crea el registro', inbound.body?.created === true);
  check('Ingesta clasifica como Requerimiento', inbound.body?.classification === 'Requerimiento');
  check('Ingesta asocia el expediente citado', inbound.body?.permitCode === 'DEMO-2027-001');
  check('Ingesta extrae el plazo', inbound.body?.extractedDeadlineISO === '2026-12-22');
  check('Ingesta crea tarea de seguimiento', typeof inbound.body?.createdTaskId === 'string' && inbound.body.createdTaskId.length > 0);
  const firstTaskId = inbound.body?.createdTaskId;

  const duplicate = await jsonPost('/api/inbound/communications', normalized, {
    Authorization: `Bearer ${token}`,
  });
  check('Duplicado responde 200', duplicate.status === 200, `status ${duplicate.status}`);
  check('Duplicado se marca como duplicate', duplicate.body?.duplicate === true);
  check('Duplicado conserva el mismo id', duplicate.body?.id === communicationId);

  const storeAfter = readStore();
  if (storeBefore && storeAfter) {
    const occurrences = storeAfter.communications.filter(
      (item) => item.externalRef === gmailId,
    );
    check('Almacén: una sola comunicación por externalRef', occurrences.length === 1, `${occurrences.length}`);
    const taskCountBefore = storeBefore.tasks.length;
    const taskCountAfter = storeAfter.tasks.length;
    check('Almacén: el duplicado no crea otra tarea', taskCountAfter === taskCountBefore + 1, `${taskCountBefore} → ${taskCountAfter}`);
    const task = storeAfter.tasks.find((item) => item.id === firstTaskId);
    check('Almacén: la tarea requiere aprobación humana', task?.requiresHumanApproval === true);
    check('Almacén: la tarea vence el 2026-12-22', task?.dueAt?.slice(0, 10) === '2026-12-22');
  }

  const inbox = await http('/comunicaciones');
  check('Bandeja muestra el correo', inbox.text.includes(gmailSubject));
  check('Bandeja muestra el remitente', inbox.text.includes('Ayuntamiento ficticio'));
  check('Bandeja muestra la clasificación', inbox.text.includes('Requerimiento'));
  check('Bandeja muestra el expediente detectado', inbox.text.includes('DEMO-2027-001'));

  notifications = await http('/api/notifications');
  check(
    'Notificación de correo nuevo',
    (notifications.body?.notifications ?? []).some(
      (item) => item.kind === 'Correo' && item.href.includes(communicationId),
    ),
  );
  check(
    'Notificación de aprobación por la tarea creada',
    (notifications.body?.notifications ?? []).some(
      (item) => item.kind === 'Aprobación' && item.href.includes('DEMO-2027-001'),
    ),
  );

  // 6. Falso plazo: una fecha sin contexto de plazo no debe crear tarea
  const meetingMail = fakeGmailMessage({
    id: `e2e-meeting-${runId}@example.test`,
    from: 'Organismo de prueba <reunion@example.test>',
    subject: 'Confirmación de reunión técnica',
    body: 'La reunión se celebrará el 18 de diciembre de 2026 a las 10:00 en la sede.',
    dateISO: '2026-12-13T11:00:00Z',
  });
  const meetingNormalized = normalizeWithWorkflow(meetingMail).normalized;
  const meetingInbound = await jsonPost(
    '/api/inbound/communications',
    meetingNormalized,
    { Authorization: `Bearer ${token}` },
  );
  check(
    'Una fecha sin contexto de plazo no se inventa como vencimiento',
    meetingInbound.body?.extractedDeadlineISO === undefined,
    `deadline ${meetingInbound.body?.extractedDeadlineISO ?? 'undefined'}`,
  );
  check(
    'Una fecha sin contexto de plazo no crea tarea',
    meetingInbound.body?.createdTaskId === undefined,
    `tarea ${meetingInbound.body?.createdTaskId ?? 'undefined'}`,
  );

  // 7. Asociación manual y revisión
  const associated = await jsonPatch(`/api/communications/${communicationId}`, {
    permitCode: 'DEMO-2027-002',
    reviewStatus: 'Revisada',
  });
  check('Asociar y revisar responde 200', associated.status === 200, `status ${associated.status}`);
  check('La comunicación queda asociada', associated.body?.communication?.permitCode === 'DEMO-2027-002');
  check('La comunicación queda revisada', associated.body?.communication?.reviewStatus === 'Revisada');

  const inboxDetail = await http(`/comunicaciones?mensaje=${communicationId}`);
  check('La bandeja muestra el nuevo expediente', inboxDetail.text.includes('DEMO-2027-002'));
  check('La bandeja muestra el estado Revisada', inboxDetail.text.includes('Revisada'));

  notifications = await http('/api/notifications');
  check(
    'El correo revisado deja de generar aviso',
    !(notifications.body?.notifications ?? []).some(
      (item) => item.href.includes(communicationId),
    ),
  );

  const invalidAssociation = await jsonPatch(`/api/communications/${communicationId}`, {
    permitCode: 'NO-EXISTE',
  });
  check('Asociar a un expediente inexistente responde 404', invalidAssociation.status === 404, `status ${invalidAssociation.status}`);

  // 8. Borrador persistente y aprobación humana
  const draftResponse = await jsonPost('/api/communications', {
    permitCode: 'DEMO-2027-003',
    subject: `Borrador E2E ${runId}`,
    body: 'Borrador de verificación. No debe enviarse.',
    channel: 'Correo',
  });
  const draftId = draftResponse.body?.communication?.id;
  check('Guardar borrador responde 201', draftResponse.status === 201, `status ${draftResponse.status}`);
  check('El borrador queda sin aprobar', draftResponse.body?.communication?.approvedByHuman === false);
  check('El borrador se marca como Borrador', draftResponse.body?.communication?.direction === 'Borrador');

  const approvedDraft = await jsonPatch(`/api/communications/${draftId}`, {
    approvedByHuman: true,
  });
  check('Aprobar borrador responde 200', approvedDraft.status === 200, `status ${approvedDraft.status}`);
  check('La aprobación exige revisión humana y queda registrada', approvedDraft.body?.communication?.approvedByHuman === true && approvedDraft.body?.communication?.reviewStatus === 'Revisada');

  // 9. Tareas
  const taskUpdate = await jsonPatch(`/api/tasks/${firstTaskId}`, {
    status: 'Completada',
  });
  check('Actualizar tarea responde 200', taskUpdate.status === 200, `status ${taskUpdate.status}`);
  check('La tarea queda completada', taskUpdate.body?.task?.status === 'Completada');

  const invalidTask = await jsonPatch(`/api/tasks/${firstTaskId}`, {
    status: 'Archivada',
  });
  check('Estado de tarea inválido responde 400', invalidTask.status === 400, `status ${invalidTask.status}`);

  const unknownTask = await jsonPatch('/api/tasks/task-inexistente', {
    status: 'Completada',
  });
  check('Tarea inexistente responde 404', unknownTask.status === 404, `status ${unknownTask.status}`);

  // 10. Seguridad del webhook
  const noAuth = await jsonPost('/api/inbound/communications', normalized);
  check('Webhook sin token responde 401', noAuth.status === 401, `status ${noAuth.status}`);

  const wrongAuth = await jsonPost('/api/inbound/communications', normalized, {
    Authorization: 'Bearer token-incorrecto',
  });
  check('Webhook con token incorrecto responde 401', wrongAuth.status === 401, `status ${wrongAuth.status}`);

  const badJson = await http('/api/inbound/communications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: '{no-json',
  });
  check('Webhook con JSON inválido responde 400', badJson.status === 400, `status ${badJson.status}`);

  const badPayload = await jsonPost(
    '/api/inbound/communications',
    { externalRef: '', subject: '' },
    { Authorization: `Bearer ${token}` },
  );
  check('Webhook con carga inválida responde 400', badPayload.status === 400, `status ${badPayload.status}`);

  const unknownPayload = await jsonPost(
    '/api/inbound/communications',
    { ...normalized, unexpected: 'x' },
    { Authorization: `Bearer ${token}` },
  );
  check('Webhook con campo desconocido responde 400', unknownPayload.status === 400, `status ${unknownPayload.status}`);

  // 11. Auditoría
  const audit = await http('/auditoria');
  check('Auditoría registra la reunión', audit.text.includes('Reunión creada'));
  check('Auditoría registra el correo', audit.text.includes('Correo entrante registrado'));
  check('Auditoría registra la asociación', audit.text.includes('Comunicación asociada a expediente'));
  check('Auditoría registra el borrador', audit.text.includes('Borrador aprobado por revisión humana'));

  // 12. El token nunca aparece en respuestas
  check(
    'El token no aparece en las respuestas HTTP',
    !JSON.stringify([inbound.body, duplicate.body, calendar.text, inbox.text]).includes(token),
  );

  // Resumen
  const failed = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas`);

  if (failed.length > 0) {
    console.log('\nFallos:');
    failed.forEach((item) => console.log(`- ${item.name}${item.detail ? ` (${item.detail})` : ''}`));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Error inesperado en la verificación E2E:', error);
  process.exit(1);
});
