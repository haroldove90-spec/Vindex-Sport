import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_URL.trim().startsWith('http') &&
      SUPABASE_ANON_KEY &&
      SUPABASE_ANON_KEY.trim().length > 10
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL!.trim(), SUPABASE_ANON_KEY!.trim());
  }
  return cachedClient;
}

export const SUPABASE_SAMPLE_TABLES = [
  'pagos',
  'ventas',
  'pedidos',
  'gastos',
  'productos',
  'clientes',
  'usuarios',
  'sublimacion_corte',
  'produccion_general',
  'costura_empaque',
] as const;

export interface SupabaseCleanupResult {
  executed: boolean;
  tablesCleared: string[];
  errors: string[];
}

/**
 * Borra registros de muestra (is_sample = true) en Supabase cuando las variables
 * VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY están configuradas.
 */
export async function clearSampleRecordsInSupabase(
  sampleIdsByTable?: Partial<Record<string, string[]>>
): Promise<SupabaseCleanupResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      executed: false,
      tablesCleared: [],
      errors: [],
    };
  }

  const tablesCleared: string[] = [];
  const errors: string[] = [];

  for (const table of SUPABASE_SAMPLE_TABLES) {
    try {
      const ids = sampleIdsByTable?.[table];
      const { error } =
        ids && ids.length > 0
          ? await client.from(table).delete().in('id', ids)
          : await client.from(table).delete().eq('is_sample', true);

      if (error) {
        // Ignore "relation does not exist" gracefully if a table hasn't been created yet
        errors.push(`${table}: ${error.message}`);
      } else {
        tablesCleared.push(table);
      }
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : 'Error desconocido'}`);
    }
  }

  return {
    executed: true,
    tablesCleared,
    errors,
  };
}
