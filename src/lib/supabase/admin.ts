import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente de servidor con credencial privada.
 *
 * Se usa exclusivamente para lecturas del repositorio en el backend.
 * La clave debe vivir en `SUPABASE_SERVER_KEY` (sin prefijo NEXT_PUBLIC_)
 * y nunca debe llegar al navegador.
 *
 * No se ejecuta ninguna escritura ni migración desde este cliente.
 */

interface ServerConfig {
  url: string;
  serverKey: string;
}

function readServerConfig(): ServerConfig {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_SERVER_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
  ) {
    throw new Error(
      'Configuración insegura: una clave de servidor no puede usar el prefijo NEXT_PUBLIC_.',
    );
  }

  const url = (
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  )?.trim();
  const serverKey = process.env.SUPABASE_SERVER_KEY?.trim();

  if (!url || !serverKey) {
    throw new Error(
      'Modo Supabase sin configurar. Define SUPABASE_URL y SUPABASE_SERVER_KEY en el entorno del servidor.',
    );
  }

  if (!url.startsWith('https://')) {
    throw new Error('SUPABASE_URL debe usar HTTPS.');
  }

  if (
    serverKey === 'YOUR_SERVER_KEY' ||
    serverKey.startsWith('sb_publishable_')
  ) {
    throw new Error(
      'SUPABASE_SERVER_KEY debe ser una clave privada de servidor, no una clave pública.',
    );
  }

  return { url, serverKey };
}

let adminClient: SupabaseClient | null = null;

export function isSupabaseServerConfigured(): boolean {
  try {
    readServerConfig();
    return true;
  } catch {
    return false;
  }
}

export function getSupabaseAdminClient(): SupabaseClient {
  if (adminClient) {
    return adminClient;
  }

  const { url, serverKey } = readServerConfig();

  adminClient = createClient(url, serverKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return adminClient;
}
