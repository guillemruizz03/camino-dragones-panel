import type { Components } from 'react-markdown';
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { resolveProjectHref } from '@/lib/project-docs/reader';

/**
 * Render de los documentos del proyecto. Admite HTML (las tablas que vienen
 * del Word), pero pasa por `rehype-sanitize`: no se ejecutan scripts, estilos
 * ni atributos de eventos aunque aparezcan en un archivo.
 */
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-8 text-xl font-semibold tracking-tight text-slate-900">{children}</h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-8 border-b border-slate-100 pb-2 text-lg font-semibold tracking-tight text-slate-900">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 text-base font-semibold text-slate-900">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-5 text-sm font-semibold text-slate-900">{children}</h4>
  ),
  p: ({ children }) => <p className="mt-3 text-sm leading-6 text-slate-700">{children}</p>,
  ul: ({ children }) => (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-slate-700">{children}</ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-2 border-brand-red/60 bg-slate-50 px-4 py-1 text-slate-600">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => {
    const target = resolveProjectHref(href);
    const external = Boolean(target && /^https?:/i.test(target));
    return (
      <a
        href={target}
        className="font-medium text-slate-900 underline decoration-brand-red/60 underline-offset-2 hover:decoration-brand-red"
        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-slate-50 text-xs text-slate-500">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-slate-100">{children}</tbody>,
  th: ({ children }) => <th className="px-3 py-2.5 align-top font-medium">{children}</th>,
  td: ({ children }) => <td className="px-3 py-2.5 align-top text-slate-700">{children}</td>,
  code: ({ children }) => (
    <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.8125rem] text-slate-800">{children}</code>
  ),
  hr: () => <hr className="my-8 border-slate-200" />,
};

export function ProjectMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="[&>*:first-child]:mt-0">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={components}
      >
        {markdown}
      </Markdown>
    </div>
  );
}
