import type {
  Authority,
  CommunicationClassification,
  InboundCommunicationInput,
  Permit,
} from '@/types';
import { addDaysISO } from '@/lib/utils/date';

export const COMMUNICATION_CLASSIFICATIONS: CommunicationClassification[] = [
  'Requerimiento',
  'Autorización',
  'Solicitud',
  'Subsanación',
  'Comunicación',
];

export interface ExtractedDeadline {
  deadlineISO: string;
  reason: string;
}

export interface InboundAnalysisResult {
  classification: CommunicationClassification;
  permit?: Permit;
  authority?: Authority;
  deadline?: ExtractedDeadline;
}

const SPANISH_MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const DEADLINE_CUE =
  /\b(plazo|limite|antes del|hasta el|fecha limite|vencimiento|vence|maximo|responder antes|subsanar antes|aportar antes)\b/;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function toValidISODate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addBusinessDaysISO(startISO: string, businessDays: number): string {
  let cursor = startISO;
  let remaining = businessDays;

  while (remaining > 0) {
    cursor = addDaysISO(cursor, 1);
    const [year, month, day] = cursor.split('-').map(Number);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (weekday !== 0 && weekday !== 6) {
      remaining -= 1;
    }
  }

  return cursor;
}

/**
 * Clasifica de forma determinista el correo entrante según su asunto y cuerpo.
 */
export function classifyCommunication(
  subject: string,
  body?: string,
): CommunicationClassification {
  const combined = normalizeText(`${subject}\n${body ?? ''}`);

  if (
    /\b(subsanacion|subsanar|subsane|subsanen|deficiencia|enmendar|completar la documentacion|documentacion incompleta|aportar.*faltante)\b/.test(
      combined,
    )
  ) {
    return 'Subsanación';
  }

  if (
    /\b(requerimiento|requerimos|se requiere|le requerimos|aportar documentacion|documentacion adicional|aclaracion|apercibimiento|previo a resolver)\b/.test(
      combined,
    )
  ) {
    return 'Requerimiento';
  }

  if (
    /\b(autorizacion|se autoriza|resolucion favorable|permiso concedido|conceder.*autorizacion|visto bueno|informe favorable|licencia concedida)\b/.test(
      combined,
    )
  ) {
    return 'Autorización';
  }

  if (
    /\b(solicitud|solicitamos|instancia|peticion|acuse de recibo|alta de expediente)\b/.test(
      combined,
    )
  ) {
    return 'Solicitud';
  }

  return 'Comunicación';
}

/**
 * Extrae una fecha límite o plazo desde asunto y cuerpo en español.
 */
export function extractDeadline(
  subject: string,
  body: string | undefined,
  referenceISO: string,
): ExtractedDeadline | undefined {
  const raw = `${subject}\n${body ?? ''}`;
  const normalized = normalizeText(raw);
  const refDate = /^\d{4}-\d{2}-\d{2}/.test(referenceISO)
    ? referenceISO.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  interface Candidate {
    deadlineISO: string;
    reason: string;
    score: number;
    index: number;
  }

  const candidates: Candidate[] = [];

  function pushCandidate(
    deadlineISO: string | null,
    index: number,
    matchedText: string,
    baseScore: number,
  ) {
    if (!deadlineISO) return;
    const contextBefore = normalized.slice(Math.max(0, index - 65), index);
    const hasCue = DEADLINE_CUE.test(contextBefore);

    // Una fecha suelta no es un plazo. Solo se acepta cuando el texto cercano
    // habla de plazo, límite, vencimiento, etc., o cuando la propia expresión
    // es relativa ("plazo de 10 días", "dentro de 5 días").
    if (!hasCue && baseScore < 5) return;

    candidates.push({
      deadlineISO,
      reason: `Plazo detectado (${matchedText.trim()})`,
      score: baseScore + (hasCue ? 10 : 0),
      index,
    });
  }

  // 1. Fechas ISO: YYYY-MM-DD
  for (const match of normalized.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const iso = toValidISODate(Number(match[1]), Number(match[2]), Number(match[3]));
    pushCandidate(iso, match.index ?? 0, match[0], 3);
  }

  // 2. Fechas españolas numéricas: DD/MM/YYYY o DD-MM-YYYY
  for (const match of normalized.matchAll(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\b/g)) {
    const iso = toValidISODate(Number(match[3]), Number(match[2]), Number(match[1]));
    pushCandidate(iso, match.index ?? 0, match[0], 3);
  }

  // 3. Fechas textuales en español: "20 de diciembre de 2026"
  for (const match of normalized.matchAll(
    /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de|del)\s+(\d{4}))?\b/g,
  )) {
    const day = Number(match[1]);
    const month = SPANISH_MONTHS[match[2]];
    const year = match[3] ? Number(match[3]) : Number(refDate.slice(0, 4));
    const iso = toValidISODate(year, month, day);
    pushCandidate(iso, match.index ?? 0, match[0], match[3] ? 4 : 2);
  }

  // 4. Plazos relativos: "en un plazo de 10 días hábiles" / "plazo de 5 días"
  for (const match of normalized.matchAll(
    /(?:plazo(?:\s+maximo)?(?:\s+de)?|dentro\s+de|dispon(?:e|dra)\s+de)\s+(\d{1,3})\s+dias(?:\s+(habiles|laborables|naturales))?/g,
  )) {
    const days = Number(match[1]);
    if (days <= 0 || days > 365) continue;
    const isBusiness =
      match[2] === 'habiles' || match[2] === 'laborables';
    const iso = isBusiness
      ? addBusinessDaysISO(refDate, days)
      : addDaysISO(refDate, days);
    pushCandidate(iso, match.index ?? 0, match[0], 5);
  }

  if (candidates.length === 0) {
    return undefined;
  }

  candidates.sort((a, b) => b.score - a.score || a.index - b.index);
  return {
    deadlineISO: candidates[0].deadlineISO,
    reason: candidates[0].reason,
  };
}

/**
 * Asocia el correo a un expediente u organismo existente sin inventar registros.
 */
export function matchPermitAndAuthority(
  input: InboundCommunicationInput,
  permits: Permit[],
  authorities: Authority[],
): { permit?: Permit; authority?: Authority } {
  let matchedPermit: Permit | undefined;

  if (input.permitCode) {
    const target = input.permitCode.trim().toLowerCase();
    matchedPermit = permits.find(
      (permit) => permit.code.trim().toLowerCase() === target,
    );
  }

  const fullText = `${input.subject}\n${input.body ?? ''}`.toLowerCase();

  if (!matchedPermit) {
    const cleanPermits = [...permits]
      .filter((permit) => !permit.code.startsWith('='))
      .sort((a, b) => b.code.length - a.code.length);

    matchedPermit = cleanPermits.find((permit) =>
      fullText.includes(permit.code.toLowerCase()),
    );
  }

  let matchedAuthority: Authority | undefined;

  if (input.authorityId) {
    matchedAuthority = authorities.find(
      (authority) => authority.id === input.authorityId,
    );
  }

  if (!matchedAuthority) {
    const senderText = normalizeText(
      `${input.fromName ?? ''} ${input.fromEmail ?? ''} ${input.subject} ${input.body ?? ''}`,
    );

    matchedAuthority = authorities.find((authority) => {
      const name = normalizeText(authority.name);
      const jurisdiction = normalizeText(authority.jurisdiction);
      return (
        (name.length >= 4 && senderText.includes(name)) ||
        (jurisdiction.length >= 4 && senderText.includes(jurisdiction))
      );
    });
  }

  if (!matchedAuthority && matchedPermit?.authorityId) {
    matchedAuthority = authorities.find(
      (authority) => authority.id === matchedPermit.authorityId,
    );
  }

  return { permit: matchedPermit, authority: matchedAuthority };
}

export function analyzeInboundCommunication(
  input: InboundCommunicationInput,
  permits: Permit[],
  authorities: Authority[],
): InboundAnalysisResult {
  const classification =
    input.classification ?? classifyCommunication(input.subject, input.body);
  const { permit, authority } = matchPermitAndAuthority(
    input,
    permits,
    authorities,
  );
  const referenceISO =
    input.receivedAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
  const deadline = input.extractedDeadlineISO
    ? {
        deadlineISO: input.extractedDeadlineISO,
        reason:
          input.extractedDeadlineReason ??
          `Plazo indicado: ${input.extractedDeadlineISO}`,
      }
    : extractDeadline(input.subject, input.body, referenceISO);

  return {
    classification,
    permit,
    authority,
    deadline,
  };
}
