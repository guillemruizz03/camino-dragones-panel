#!/usr/bin/env node
/**
 * Simula el webhook de n8n con un correo ficticio.
 *
 * Uso:
 *   INBOUND_WEBHOOK_TOKEN=... npm run demo:inbound
 *   INBOUND_WEBHOOK_TOKEN=... node scripts/simulate-inbound.mjs "DEMO-2027-001"
 *
 * No conecta con Gmail, no envía correos y no contiene datos reales.
 */

import { readFileSync } from 'node:fs';

// Carga sencilla de .env.local para que el script funcione igual que Next.
try {
  const env = readFileSync('.env.local', 'utf8');

  for (const line of env.split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);

    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
} catch {
  // Sin .env.local se usan las variables del proceso.
}

const baseUrl = process.env.PANEL_URL ?? 'http://localhost:3000';
const token = process.env.INBOUND_WEBHOOK_TOKEN;

if (!token) {
  console.error(
    'Falta INBOUND_WEBHOOK_TOKEN. Añádelo al entorno del servidor y repite.',
  );
  process.exit(1);
}

const permitCode = process.argv[2];
const externalRef =
  process.env.DEMO_EXTERNAL_REF ??
  `demo-message-${Date.now()}@example.test`;
const receivedAt = new Date().toISOString();

const payload = {
  externalRef,
  subject: 'Solicitud ficticia de aclaración del recorrido',
  body:
    'Buenos días:\n\nEste es un correo ficticio generado para probar la bandeja de entrada. ' +
    'No procede de ningún organismo real.\n\nRogamos revisen el tramo indicado y respondan cuando puedan.\n\nUn saludo.',
  fromName: 'Organismo de prueba',
  fromEmail: 'organismo@example.test',
  receivedAt,
  webLink: `https://mail.google.com/mail/u/0/#inbox/${encodeURIComponent(externalRef)}`,
  gmailThreadId: `thread-${externalRef}`,
  ...(permitCode ? { permitCode } : {}),
};

const response = await fetch(`${baseUrl}/api/inbound/communications`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify(payload),
});

const data = await response.json().catch(() => ({}));

if (!response.ok) {
  console.error(`Error ${response.status}:`, data.error ?? 'sin detalle');
  process.exit(1);
}

console.log(
  data.duplicate
    ? `Duplicado ignorado (${data.id}).`
    : `Correo registrado (${data.id}).`,
);
console.log(`Referencia externa: ${externalRef}`);
console.log('Abre /comunicaciones para revisarlo y asociarlo a un expediente.');
