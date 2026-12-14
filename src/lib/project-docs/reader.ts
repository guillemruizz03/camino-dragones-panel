import { promises as fs } from 'node:fs';
import path from 'node:path';
import type {
  ProjectAttachment,
  ProjectDocument,
  ProjectDocumentContent,
} from '@/types';

/**
 * Lectura de `content/documentacion/`.
 *
 * - Cada `.md` es un documento; su título es el primer `# `.
 * - El orden es el del nombre de archivo (`01-`, `02-`…).
 * - El resto de archivos visibles son adjuntos descargables.
 *
 * Solo se sirven nombres que existen en la carpeta: nunca se construye una
 * ruta a partir de lo que llega en la URL.
 */

export function resolveProjectDocsDir(): string {
  return path.join(process.cwd(), 'content', 'documentacion');
}

const CONTENT_TYPES: Record<string, string> = {
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function contentTypeFor(fileName: string): string {
  return (
    CONTENT_TYPES[path.extname(fileName).toLowerCase()] ??
    'application/octet-stream'
  );
}

export function extractTitle(markdown: string): string | null {
  const match = /^#[ \t]+(.+?)[ \t#]*$/m.exec(markdown);
  return match ? match[1].trim() : null;
}

/** Quita el primer `# ` (y la línea en blanco siguiente) del cuerpo. */
export function stripTitle(markdown: string): string {
  return markdown.replace(/^#[ \t]+.+\r?\n(\r?\n)?/m, '');
}

async function listFiles(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

const isMarkdown = (name: string) => name.toLowerCase().endsWith('.md');

function toDocument(fileName: string, raw: string): ProjectDocument {
  const slug = fileName.replace(/\.md$/i, '');
  return { slug, title: extractTitle(raw) ?? slug, fileName };
}

export async function listProjectDocuments(
  dir: string = resolveProjectDocsDir(),
): Promise<ProjectDocument[]> {
  const files = (await listFiles(dir)).filter(isMarkdown);
  return Promise.all(
    files.map(async (fileName) =>
      toDocument(fileName, await fs.readFile(path.join(dir, fileName), 'utf8')),
    ),
  );
}

export async function listProjectAttachments(
  dir: string = resolveProjectDocsDir(),
): Promise<ProjectAttachment[]> {
  const files = (await listFiles(dir)).filter((name) => !isMarkdown(name));
  return Promise.all(
    files.map(async (fileName) => ({
      fileName,
      sizeBytes: (await fs.stat(path.join(dir, fileName))).size,
      contentType: contentTypeFor(fileName),
    })),
  );
}

export async function readProjectDocument(
  slug: string,
  dir: string = resolveProjectDocsDir(),
): Promise<ProjectDocumentContent | null> {
  const fileName = (await listFiles(dir)).find(
    (name) => isMarkdown(name) && name.replace(/\.md$/i, '') === slug,
  );
  if (!fileName) return null;

  const raw = await fs.readFile(path.join(dir, fileName), 'utf8');
  return {
    document: toDocument(fileName, raw),
    markdown: stripTitle(raw),
  };
}

/** Ruta absoluta de un archivo de la carpeta, o `null` si no existe en ella. */
export async function resolveProjectFile(
  fileName: string,
  dir: string = resolveProjectDocsDir(),
): Promise<{ filePath: string; contentType: string } | null> {
  const match = (await listFiles(dir)).find((name) => name === fileName);
  if (!match) return null;

  return {
    filePath: path.join(dir, match),
    contentType: contentTypeFor(match),
  };
}

/**
 * Convierte un enlace relativo del Markdown en una ruta del panel.
 * `otro.md` → página del documento; `archivo.docx` → descarga.
 * Los enlaces absolutos y anclas se dejan como están.
 */
export function resolveProjectHref(href: string | undefined): string | undefined {
  if (!href) return href;
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return href;

  const [target, hash] = href.split('#');
  const name = decodeURIComponentSafe(target.replace(/^\.\//, ''));
  if (!name || name.includes('/')) return href;

  const suffix = hash ? `#${hash}` : '';
  if (isMarkdown(name)) {
    return `/documentacion/proyecto/${encodeURIComponent(name.replace(/\.md$/i, ''))}${suffix}`;
  }
  return `/documentacion/archivos/${encodeURIComponent(name)}`;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
