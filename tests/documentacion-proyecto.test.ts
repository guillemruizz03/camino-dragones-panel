import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  extractTitle,
  listProjectAttachments,
  listProjectDocuments,
  readProjectDocument,
  resolveProjectDocsDir,
  resolveProjectFile,
  resolveProjectHref,
} from '@/lib/project-docs/reader';

async function carpeta() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'docs-'));
  await writeFile(path.join(dir, '10-b.md'), '# Segundo\n\nTexto', 'utf8');
  await writeFile(path.join(dir, '02-a.md'), 'Sin título', 'utf8');
  await writeFile(path.join(dir, 'Plan.docx'), 'binario', 'utf8');
  await writeFile(path.join(dir, '.DS_Store'), '', 'utf8');
  return dir;
}

describe('documentos del proyecto', () => {
  it('lista los Markdown por nombre y los demás archivos como adjuntos', async () => {
    const dir = await carpeta();
    const documents = await listProjectDocuments(dir);
    const attachments = await listProjectAttachments(dir);

    expect(documents.map((document) => [document.slug, document.title])).toEqual([
      ['02-a', '02-a'],
      ['10-b', 'Segundo'],
    ]);
    expect(attachments).toEqual([
      expect.objectContaining({ fileName: 'Plan.docx', sizeBytes: 7 }),
    ]);
    expect(attachments[0].contentType).toContain('wordprocessingml');
  });

  it('lee un documento sin su título y no sale de la carpeta', async () => {
    const dir = await carpeta();
    await expect(readProjectDocument('10-b', dir)).resolves.toMatchObject({
      markdown: 'Texto',
      document: { title: 'Segundo' },
    });
    await expect(readProjectDocument('../10-b', dir)).resolves.toBeNull();
    await expect(resolveProjectFile('../../etc/passwd', dir)).resolves.toBeNull();
    await expect(resolveProjectFile('.DS_Store', dir)).resolves.toBeNull();
    await expect(resolveProjectFile('Plan.docx', dir)).resolves.not.toBeNull();
  });

  it('convierte enlaces relativos en rutas del panel', () => {
    expect(resolveProjectHref('02-a.md#resumen')).toBe('/documentacion/proyecto/02-a#resumen');
    expect(resolveProjectHref('./Plan de permisos.docx')).toBe(
      '/documentacion/archivos/Plan%20de%20permisos.docx',
    );
    expect(resolveProjectHref('https://transit.gencat.cat/')).toBe('https://transit.gencat.cat/');
    expect(resolveProjectHref('#seccion')).toBe('#seccion');
    expect(resolveProjectHref('../fuera.md')).toBe('../fuera.md');
  });

  it('el contenido real tiene título en cada documento y el Word adjunto', async () => {
    const dir = resolveProjectDocsDir();
    const documents = await listProjectDocuments(dir);
    expect(documents.length).toBeGreaterThanOrEqual(4);
    expect(documents.every((document) => document.title !== document.slug)).toBe(true);
    expect((await listProjectAttachments(dir)).map((item) => item.fileName)).toContain(
      'Estrategia_permisos_2027_Camino_de_Dragones.docx',
    );
    expect(extractTitle('texto\n# Título ##\n')).toBe('Título');
  });
});
