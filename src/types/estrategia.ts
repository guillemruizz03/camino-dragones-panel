import type { z } from 'zod';
import type {
  estadoTareaSchema,
  estrategiaSchema,
  grupoMunicipioSchema,
  municipioAltaSchema,
  municipioPatchSchema,
  municipioSchema,
  pasoSchema,
  provinciaSchema,
  tareaPatchSchema,
  tareaSchema,
  tipoMunicipioSchema,
} from '@/lib/validation/estrategia';

export type EstadoTarea = z.infer<typeof estadoTareaSchema>;
export type GrupoMunicipio = z.infer<typeof grupoMunicipioSchema>;
export type TipoMunicipio = z.infer<typeof tipoMunicipioSchema>;
export type Provincia = z.infer<typeof provinciaSchema>;
export type PasoEstrategia = z.infer<typeof pasoSchema>;
export type TareaEstrategia = z.infer<typeof tareaSchema>;
export type MunicipioEstrategia = z.infer<typeof municipioSchema>;
export type EstrategiaPermisos = z.infer<typeof estrategiaSchema>;
export type TareaPatch = z.infer<typeof tareaPatchSchema>;
export type MunicipioAlta = z.input<typeof municipioAltaSchema>;
export type MunicipioPatch = z.infer<typeof municipioPatchSchema>;

/** Paso de un municipio ya resuelto para la vista. */
export interface PasoMunicipioVista extends PasoEstrategia {
  hecho: boolean;
  /** Aclaración que depende del municipio (p. ej., instancia de comunicación). */
  detalle?: string;
}

export interface MunicipioVista extends MunicipioEstrategia {
  pasosVista: PasoMunicipioVista[];
  pasosHechos: number;
  /** Cuenta para el objetivo de instancias (no es `Solo 2026`). */
  cuentaParaObjetivo: boolean;
  instanciaPresentada: boolean;
}

export interface ResumenEstrategia {
  objetivoInstancias: number;
  instanciasPresentadas: number;
  tareasHechas: number;
  tareasTotal: number;
  municipiosTotal: number;
  municipiosPorGrupo: Record<GrupoMunicipio, number>;
  resolucionesRecibidas: number;
}

export interface EstrategiaVista {
  resumen: ResumenEstrategia;
  bloques: { bloque: string; tareas: TareaEstrategia[] }[];
  municipios: MunicipioVista[];
}
