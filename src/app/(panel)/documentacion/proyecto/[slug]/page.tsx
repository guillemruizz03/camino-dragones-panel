import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ProjectMarkdown } from '@/components/modules/documentacion/project-markdown';
import { getProjectDocument } from '@/services/documentacion-proyecto';

export const dynamic = 'force-dynamic';

export default async function ProjectDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const content =
    (await getProjectDocument(slug)) ??
    (await getProjectDocument(decodeURIComponent(slug)));

  if (!content) {
    notFound();
  }

  return (
    <>
      <PageHeader
        eyebrow="Documentos del proyecto"
        title={content.document.title}
        description={content.document.fileName}
        actions={
          <Link href="/documentacion" className={buttonStyles('secondary')}>
            <ArrowLeft size={15} aria-hidden="true" />
            Volver a Documentación
          </Link>
        }
      />
      <Card className="px-5 py-6 sm:px-8">
        <article className="max-w-3xl">
          <ProjectMarkdown markdown={content.markdown} />
        </article>
      </Card>
    </>
  );
}
