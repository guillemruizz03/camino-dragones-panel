#!/usr/bin/env node
/**
 * Comprobación de la interfaz del calendario con Chrome headless (CDP).
 *
 * Verifica de verdad las vistas semanal y diaria, además del formulario de
 * edición, porque son estado de cliente y no aparecen en el HTML del servidor.
 *
 * Requisitos:
 *   - Chrome instalado (o CHROME_PATH).
 *   - Servidor del panel arrancado en modo demo.
 *   - E2E_STORE_PATH apuntando al almacén demo para localizar una reunión.
 *
 * Uso:
 *   PANEL_URL=http://localhost:3000 E2E_STORE_PATH=.data/demo-store.json \
 *     node scripts/check-calendar-ui.mjs
 */

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const panelUrl = (process.env.PANEL_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
const storePath = process.env.E2E_STORE_PATH;
const chromePath =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = Number(process.env.CDP_PORT ?? 9333);

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForChrome() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (response.ok) return response.json();
    } catch {
      // Chrome todavía no escucha.
    }
    await sleep(250);
  }
  throw new Error('Chrome no abrió el puerto de depuración.');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const pending = new Map();
    let nextId = 1;

    socket.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          socket.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => pending.set(id, { res, rej }));
        },
        close() {
          socket.close();
        },
      });
    });

    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id && pending.has(message.id)) {
        const { res, rej } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) rej(new Error(message.error.message));
        else res(message.result);
      }
    });

    socket.addEventListener('error', () => reject(new Error('Error de WebSocket con Chrome.')));
  });
}

async function main() {
  if (!storePath) {
    throw new Error('Falta E2E_STORE_PATH para localizar la reunión de prueba.');
  }

  const store = JSON.parse(readFileSync(storePath, 'utf8'));
  const meeting = [...store.meetings]
    .filter((item) => item.title.startsWith('Reunión E2E'))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  if (!meeting) {
    throw new Error('No hay ninguna reunión "Reunión E2E" en el almacén demo.');
  }

  const dateISO = meeting.startsAt.slice(0, 10);
  const startTime = meeting.startsAt.slice(11, 16);
  const endTime = meeting.endsAt.slice(11, 16);
  const expectedRange = `${startTime} – ${endTime}`;
  const longDate = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateISO}T00:00:00Z`));

  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=/tmp/camino-cdp-${process.pid}`,
      '--window-size=1440,1600',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  try {
    await waitForChrome();
    const target = await fetch(`http://127.0.0.1:${debugPort}/json/new`, {
      method: 'PUT',
    }).then((response) => response.json());

    const client = await connect(target.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Page.navigate', { url: `${panelUrl}/calendario` });

    async function evaluate(expression) {
      const result = await client.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.text ?? 'Error al evaluar en la página.');
      }
      return result.result?.value;
    }

    async function bodyText() {
      return evaluate('document.body.innerText');
    }

    async function waitForText(text, timeoutMs = 10_000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const body = await bodyText();
        if (body.includes(text)) return true;
        await sleep(250);
      }
      return false;
    }

    await waitForText('Calendario');
    check('La página del calendario carga', true);

    const monthText = await bodyText();
    const visibleMeeting = store.meetings
      .filter((item) => item.title.startsWith('Reunión E2E'))
      .find((item) => monthText.includes(item.title));
    check(
      'Vista mensual muestra alguna reunión de prueba',
      Boolean(visibleMeeting),
      visibleMeeting?.title ?? 'ninguna',
    );
    check('Vista mensual muestra la hora de inicio', monthText.includes(startTime));

    const shot = await client.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync('/tmp/camino-ui-month.png', Buffer.from(shot.data, 'base64'));

    // Selecciona el día de la reunión y cambia a vista semanal.
    const cellFound = await evaluate(`(() => {
      const cell = [...document.querySelectorAll('button[aria-label]')]
        .find((button) => button.getAttribute('aria-label').startsWith(${JSON.stringify(longDate)}));
      cell?.click();
      return Boolean(cell);
    })()`);
    check('El día de la reunión se puede seleccionar', cellFound, longDate);
    await sleep(300);

    await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')]
        .find((item) => item.textContent.trim() === 'Semanal');
      button?.click();
      return Boolean(button);
    })()`);
    await sleep(600);

    const weekText = await bodyText();
    check('Vista semanal muestra la reunión', weekText.includes(meeting.title));
    check('Vista semanal muestra el rango horario', weekText.includes(expectedRange), expectedRange);

    await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')]
        .find((item) => item.textContent.trim() === 'Diaria');
      button?.click();
      return Boolean(button);
    })()`);
    await sleep(600);

    const dayText = await bodyText();
    check('Vista diaria muestra la reunión', dayText.includes(meeting.title));
    check('Vista diaria muestra el rango horario', dayText.includes(expectedRange), expectedRange);

    await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')]
        .find((item) => item.textContent.trim() === 'Editar');
      button?.click();
      return Boolean(button);
    })()`);
    await sleep(500);

    const editText = await bodyText();
    check('El formulario de edición se abre', editText.includes('Editar reunión'));
    check('El formulario conserva la hora', editText.includes(startTime));

    const editShot = await client.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync('/tmp/camino-ui-edit.png', Buffer.from(editShot.data, 'base64'));

    client.close();
  } finally {
    chrome.kill('SIGTERM');
  }

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones correctas`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('Error en la comprobación de interfaz:', error.message);
  process.exit(1);
});
