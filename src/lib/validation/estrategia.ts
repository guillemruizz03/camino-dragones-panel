import { z } from 'zod';

/** Formato de `content/estrategia-2027.json` (ver docs/DOCUMENTOS_Y_ESTRATEGIA.md). */

export const ESTADOS_TAREA = ['pendiente', 'en-curso', 'hecho'] as const;
export const GRUPOS_MUNICIPIO = ['Nuevo 2027', 'Repetido', 'Solo 2026'] as const;
export const TIPOS_MUNICIPIO = ['Relevo', 'Paso', ''] as const;
export const PROVINCIAS = ['Girona', 'Barcelona', ''] as const;

const texto = (max: number) => z.string().trim().max(max);

export const estadoTareaSchema = z.enum(ESTADOS_TAREA);
export const grupoMunicipioSchema = z.enum(GRUPOS_MUNICIPIO);
export const tipoMunicipioSchema = z.enum(TIPOS_MUNICIPIO);
export const provinciaSchema = z.enum(PROVINCIAS);

export const pasoSchema = z.object({
  id: z.string().min(1),
  titulo: z.string().min(1),
});

export const tareaSchema = z.object({
  id: z.string().min(1),
  bloque: z.string().min(1),
  titulo: z.string().min(1),
  nota: z.string(),
  estado: estadoTareaSchema,
});

export const municipioSchema = z.object({
  id: z.string().min(1),
  nombre: z.string(),
  grupo: grupoMunicipioSchema,
  tipo: tipoMunicipioSchema,
  provincia: provinciaSchema,
  expediente2026: z.string(),
  tecnico: z.string(),
  via: z.string(),
  registro: z.string(),
  notas: z.string(),
  pasos: z.record(z.string(), z.boolean()),
});

export const estrategiaSchema = z.object({
  objetivoInstancias: z.number().int().nonnegative(),
  pasos: z.object({
    'Nuevo 2027': z.array(pasoSchema),
    Repetido: z.array(pasoSchema),
    'Solo 2026': z.array(pasoSchema),
  }),
  tareas: z.array(tareaSchema),
  municipios: z.array(municipioSchema),
});

/** PATCH /api/estrategia/tareas/[id] */
export const tareaPatchSchema = z
  .object({
    estado: estadoTareaSchema.optional(),
    nota: texto(2000).optional(),
  })
  .strict()
  .refine((value) => value.estado !== undefined || value.nota !== undefined, {
    message: 'Indica el estado o la nota.',
  });

/** POST /api/estrategia/municipios */
export const municipioAltaSchema = z
  .object({
    nombre: texto(120).min(1, 'El nombre del municipio es obligatorio.'),
    grupo: grupoMunicipioSchema,
    tipo: tipoMunicipioSchema.default(''),
    provincia: provinciaSchema.default(''),
  })
  .strict();

/** PATCH /api/estrategia/municipios/[id] */
export const municipioPatchSchema = z
  .object({
    nombre: texto(120).min(1).optional(),
    grupo: grupoMunicipioSchema.optional(),
    tipo: tipoMunicipioSchema.optional(),
    provincia: provinciaSchema.optional(),
    expediente2026: texto(200).optional(),
    tecnico: texto(200).optional(),
    via: texto(200).optional(),
    registro: texto(200).optional(),
    notas: texto(4000).optional(),
    paso: z
      .object({ id: z.string().min(1), hecho: z.boolean() })
      .strict()
      .optional(),
  })
  .strict();
