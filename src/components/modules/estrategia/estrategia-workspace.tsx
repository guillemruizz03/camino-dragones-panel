'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type {
  EstadoTarea,
  EstrategiaVista,
  GrupoMunicipio,
  MunicipioVista,
  Provincia,
  TipoMunicipio,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/progress';
import type { StatusTone } from '@/lib/utils/status';
import { cn } from '@/lib/utils/cn';

const GRUPOS: GrupoMunicipio[] = ['Nuevo 2027', 'Repetido', 'Solo 2026'];

const ESTADOS: { value: EstadoTarea; label: string; tone: StatusTone }[] = [
  { value: 'pendiente', label: 'Pendiente', tone: 'warning' },
  { value: 'en-curso', label: 'En curso', tone: 'info' },
  { value: 'hecho', label: 'Hecho', tone: 'success' },
];

const GRUPO_TONE: Record<GrupoMunicipio, StatusTone> = {
  'Nuevo 2027': 'danger',
  Repetido: 'info',
  'Solo 2026': 'neutral',
};

const fieldClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200';

type Pendiente = (path: string, init: RequestInit, ok?: string) => Promise<boolean>;

export function EstrategiaWorkspace({ inicial }: { inicial: EstrategiaVista }) {
  const [vista, setVista] = useState(inicial);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [filtro, setFiltro] = useState<GrupoMunicipio | 'Todos'>('Todos');

  const enviar: Pendiente = async (path, init, ok) => {
    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch(path, {
        ...init,
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await response.json()) as { vista?: EstrategiaVista; error?: string };
      if (!response.ok || !data.vista) {
        throw new Error(data.error ?? 'No se pudo guardar el cambio.');
      }
      setVista(data.vista);
      if (ok) setFeedback(ok);
      return true;
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'No se pudo guardar el cambio.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const { resumen } = vista;
  const municipios = useMemo(
    () =>
      filtro === 'Todos'
        ? vista.municipios
        : vista.municipios.filter((municipio) => municipio.grupo === filtro),
    [vista.municipios, filtro],
  );

  return (
    <>
      <section
        aria-label="Resumen de la estrategia"
        className="mb-6 grid grid-cols-2 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {[
          {
            label: 'Instancias presentadas',
            value: `${resumen.instanciasPresentadas} de ${resumen.objetivoInstancias}`,
            tone: 'info' as const,
          },
          {
            label: 'Tareas generales hechas',
            value: `${resumen.tareasHechas} de ${resumen.tareasTotal}`,
            tone: 'success' as const,
          },
          { label: 'Municipios dados de alta', value: resumen.municipiosTotal, tone: 'neutral' as const },
          { label: 'Resoluciones recibidas', value: resumen.resolucionesRecibidas, tone: 'warning' as const },
        ].map((item) => (
          <div key={item.label} className="flex min-w-0 items-center justify-between gap-2 px-3 py-4 sm:px-5">
            <span className="text-sm text-slate-600">{item.label}</span>
            <Badge tone={item.tone} className="whitespace-nowrap tabular-nums">{item.value}</Badge>
          </div>
        ))}
      </section>

      <p role="status" aria-live="polite" className="mb-3 min-h-5 text-xs text-slate-600">
        {busy ? 'Guardando…' : feedback}
      </p>

      <div className="grid gap-5 xl:grid-cols-2">
        {vista.bloques.map((bloque) => {
          const hechas = bloque.tareas.filter((tarea) => tarea.estado === 'hecho').length;
          return (
            <Card key={bloque.bloque}>
              <CardHeader
                title={bloque.bloque}
                description={`${hechas} de ${bloque.tareas.length} hechas`}
              />
              <ul className="divide-y divide-slate-100">
                {bloque.tareas.map((tarea) => (
                  <li key={tarea.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'text-sm font-medium text-slate-800',
                          tarea.estado === 'hecho' && 'text-slate-400 line-through',
                        )}
                      >
                        {tarea.titulo}
                      </p>
                      {tarea.nota ? (
                        <p className="mt-0.5 text-xs leading-5 text-slate-500">{tarea.nota}</p>
                      ) : null}
                    </div>
                    <select
                      value={tarea.estado}
                      disabled={busy}
                      aria-label={`Estado de «${tarea.titulo}»`}
                      onChange={(event) =>
                        void enviar(
                          `/api/estrategia/tareas/${encodeURIComponent(tarea.id)}`,
                          {
                            method: 'PATCH',
                            body: JSON.stringify({ estado: event.target.value }),
                          },
                          'Tarea actualizada.',
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
                    >
                      {ESTADOS.map((estado) => (
                        <option key={estado.value} value={estado.value}>
                          {estado.label}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Municipios"
          description="Primero los nuevos de 2027, después los repetidos y al final los que solo estaban en 2026. Los de «Solo 2026» no cuentan para las instancias."
        />
        <AltaMunicipio busy={busy} enviar={enviar} />
        <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-3" role="group" aria-label="Filtrar por grupo">
          {(['Todos', ...GRUPOS] as const).map((grupo) => {
            const total =
              grupo === 'Todos' ? resumen.municipiosTotal : resumen.municipiosPorGrupo[grupo];
            return (
              <button
                key={grupo}
                type="button"
                onClick={() => setFiltro(grupo)}
                aria-pressed={filtro === grupo}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors',
                  filtro === grupo
                    ? 'bg-slate-900 text-white ring-slate-900'
                    : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50',
                )}
              >
                {grupo} · {total}
              </button>
            );
          })}
        </div>

        {municipios.length === 0 ? (
          <EmptyState
            title={
              resumen.municipiosTotal === 0
                ? 'Todavía no hay municipios'
                : 'No hay municipios en este grupo'
            }
            description={
              resumen.municipiosTotal === 0
                ? 'Se dan de alta cuando esté la lista de municipios de la ruta 2026 y la de 2027.'
                : 'Elige otro grupo para ver el resto.'
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {municipios.map((municipio) => (
              <MunicipioItem key={municipio.id} municipio={municipio} busy={busy} enviar={enviar} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function AltaMunicipio({ busy, enviar }: { busy: boolean; enviar: Pendiente }) {
  const [nombre, setNombre] = useState('');
  const [grupo, setGrupo] = useState<GrupoMunicipio>('Nuevo 2027');
  const [tipo, setTipo] = useState<TipoMunicipio>('');
  const [provincia, setProvincia] = useState<Provincia>('');

  return (
    <form
      className="grid gap-2 border-b border-slate-100 px-5 py-4 sm:grid-cols-[minmax(10rem,1.4fr)_repeat(3,minmax(7rem,1fr))_auto]"
      onSubmit={async (event) => {
        event.preventDefault();
        const ok = await enviar(
          '/api/estrategia/municipios',
          { method: 'POST', body: JSON.stringify({ nombre, grupo, tipo, provincia }) },
          `${nombre.trim()} añadido.`,
        );
        if (ok) setNombre('');
      }}
    >
      <input
        value={nombre}
        onChange={(event) => setNombre(event.target.value)}
        placeholder="Nombre del municipio"
        aria-label="Nombre del municipio"
        required
        maxLength={120}
        className={fieldClass}
      />
      <select value={grupo} onChange={(event) => setGrupo(event.target.value as GrupoMunicipio)} aria-label="Grupo" className={fieldClass}>
        {GRUPOS.map((item) => (
          <option key={item} value={item}>{item}</option>
        ))}
      </select>
      <select value={tipo} onChange={(event) => setTipo(event.target.value as TipoMunicipio)} aria-label="Tipo" className={fieldClass}>
        <option value="">Tipo sin definir</option>
        <option value="Relevo">Relevo</option>
        <option value="Paso">Paso</option>
      </select>
      <select value={provincia} onChange={(event) => setProvincia(event.target.value as Provincia)} aria-label="Provincia" className={fieldClass}>
        <option value="">Provincia sin definir</option>
        <option value="Girona">Girona</option>
        <option value="Barcelona">Barcelona</option>
      </select>
      <Button type="submit" disabled={busy || !nombre.trim()}>
        <Plus size={15} aria-hidden="true" />
        Añadir
      </Button>
    </form>
  );
}

const CAMPOS: { key: 'expediente2026' | 'tecnico' | 'via' | 'registro'; label: string }[] = [
  { key: 'expediente2026', label: 'Expediente 2026' },
  { key: 'tecnico', label: 'Técnico de contacto' },
  { key: 'via', label: 'Vía de presentación' },
  { key: 'registro', label: 'Nº de registro' },
];

function MunicipioItem({
  municipio,
  busy,
  enviar,
}: {
  municipio: MunicipioVista;
  busy: boolean;
  enviar: Pendiente;
}) {
  const [campos, setCampos] = useState({
    expediente2026: municipio.expediente2026,
    tecnico: municipio.tecnico,
    via: municipio.via,
    registro: municipio.registro,
    notas: municipio.notas,
  });
  const url = `/api/estrategia/municipios/${encodeURIComponent(municipio.id)}`;
  const total = municipio.pasosVista.length;
  const cambiado = (Object.keys(campos) as (keyof typeof campos)[]).some(
    (key) => campos[key] !== municipio[key],
  );

  return (
    <li>
      <details className="group">
        <summary className="grid cursor-pointer list-none gap-3 px-5 py-4 hover:bg-slate-50/70 md:grid-cols-[minmax(12rem,1.2fr)_minmax(10rem,1fr)] md:items-center">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800">{municipio.nombre}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone={GRUPO_TONE[municipio.grupo]}>{municipio.grupo}</Badge>
              {municipio.tipo ? <Badge>{municipio.tipo}</Badge> : null}
              {municipio.provincia ? <Badge>{municipio.provincia}</Badge> : null}
              {municipio.instanciaPresentada ? (
                <Badge tone="success">
                  <Check size={12} aria-hidden="true" />
                  Instancia presentada
                </Badge>
              ) : null}
            </div>
          </div>
          <Progress
            value={total ? (municipio.pasosHechos / total) * 100 : 0}
            label={`${municipio.pasosHechos} de ${total} pasos`}
          />
        </summary>

        <div className="grid gap-5 border-t border-slate-100 bg-slate-50/40 px-5 py-4 lg:grid-cols-2">
          <fieldset>
            <legend className="text-xs font-medium uppercase tracking-wide text-slate-400">Pasos</legend>
            <ul className="mt-2 space-y-2">
              {municipio.pasosVista.map((paso) => (
                <li key={paso.id}>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={paso.hecho}
                      disabled={busy}
                      onChange={(event) =>
                        void enviar(url, {
                          method: 'PATCH',
                          body: JSON.stringify({ paso: { id: paso.id, hecho: event.target.checked } }),
                        })
                      }
                      className="mt-0.5 size-4 accent-[var(--color-brand-red)]"
                    />
                    <span>
                      <span className={cn(paso.hecho && 'text-slate-400 line-through')}>{paso.titulo}</span>
                      {paso.detalle ? (
                        <span className="block text-xs text-slate-500">{paso.detalle}</span>
                      ) : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <form
            className="grid gap-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              void enviar(url, { method: 'PATCH', body: JSON.stringify(campos) }, 'Datos guardados.');
            }}
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              {CAMPOS.map((campo) => (
                <label key={campo.key} className="text-xs text-slate-500">
                  {campo.label}
                  <input
                    value={campos[campo.key]}
                    maxLength={200}
                    onChange={(event) => setCampos({ ...campos, [campo.key]: event.target.value })}
                    className={cn(fieldClass, 'mt-1')}
                  />
                </label>
              ))}
            </div>
            <label className="text-xs text-slate-500">
              Notas
              <textarea
                value={campos.notas}
                rows={3}
                maxLength={4000}
                onChange={(event) => setCampos({ ...campos, notas: event.target.value })}
                className={cn(fieldClass, 'mt-1')}
              />
            </label>
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`¿Quitar ${municipio.nombre} de la lista?`)) {
                    void enviar(url, { method: 'DELETE' }, `${municipio.nombre} quitado.`);
                  }
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                Quitar
              </Button>
              <Button type="submit" variant="secondary" disabled={busy || !cambiado}>
                Guardar datos
              </Button>
            </div>
          </form>
        </div>
      </details>
    </li>
  );
}
