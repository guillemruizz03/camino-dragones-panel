export const APP_NAME = 'Camino de Dragones';
export const APP_SUBTITLE = 'Gestión de permisos';
export const APP_VERSION = '0.2.0';

/** Fecha actual del panel según la zona horaria del proyecto. */
export function getCurrentISODate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** Ventana usada para calcular los próximos vencimientos del panel. */
export const UPCOMING_WINDOW_DAYS = 15;

export const DEMO_NOTICE =
  'Entorno de demostración: todos los datos son ficticios y las acciones externas están deshabilitadas.';

/**
 * Etiqueta única para información que no existe en la fuente de datos.
 * Evita mostrar valores de presentación como si fueran datos reales.
 */
export const NOT_AVAILABLE = 'No disponible';
