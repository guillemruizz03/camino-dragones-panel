export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

const DEFAULT_URL = 'https://YOUR_PROJECT.supabase.co';
const DEFAULT_ANON_KEY = 'YOUR_PUBLISHABLE_KEY';

/**
 * Devuelve la configuración pública de Supabase o `null` si no está definida.
 * Rechaza explícitamente claves secretas para evitar fugas desde el frontend.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey || url === DEFAULT_URL || anonKey === DEFAULT_ANON_KEY) {
    return null;
  }

  if (
    anonKey.startsWith('sb_secret_') ||
    anonKey.toLowerCase().includes('service_role')
  ) {
    throw new Error(
      'Configuración insegura: una clave secreta de Supabase nunca debe estar en NEXT_PUBLIC_.',
    );
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}
