'use server';

import { revalidatePath } from 'next/cache';
import { requireAthleteAction } from '@/lib/auth/guards';
import { importMenus, type ImportSummary } from '@/lib/services/school-menus';
import { parseMenuCsv, type ParsedMenuRow, type RejectedRow } from '@/lib/nutrition/csv';
import { fromException } from './state';

export interface MenuImportState {
  status: 'idle' | 'preview' | 'done' | 'error';
  message?: string;
  /** El CSV leído, para poder confirmar sin volver a subir el fichero. */
  csv?: string;
  rows?: ParsedMenuRow[];
  rejected?: RejectedRow[];
  summary?: ImportSummary;
}

export const idleImportState: MenuImportState = { status: 'idle' };

const MAX_BYTES = 256 * 1024;

/**
 * Importa un menú desde CSV, en dos pasos.
 *
 * Primero enseña qué se va a guardar y qué filas se rechazan y por qué; sólo
 * al confirmar se escribe. El contenido del fichero son datos, nunca
 * instrucciones.
 */
export async function importMenuAction(_prev: MenuImportState, formData: FormData): Promise<MenuImportState> {
  try {
    const { athlete } = await requireAthleteAction();

    let csv = String(formData.get('csv') ?? '');
    const file = formData.get('file');
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return { status: 'error', message: 'El fichero pasa de 256 KB. Súbelo por semanas.' };
      }
      csv = await file.text();
    }
    if (csv.trim() === '') {
      return { status: 'error', message: 'Pega el CSV o elige un fichero.' };
    }

    const { rows, rejected } = parseMenuCsv(csv);

    if (formData.get('confirm') !== 'si') {
      if (rows.length === 0) {
        return {
          status: 'error',
          message: 'No hay ninguna fila aprovechable. Revisa las columnas «fecha» y «comida».',
          csv,
          rows,
          rejected,
        };
      }
      return {
        status: 'preview',
        message: `${rows.length} ${rows.length === 1 ? 'día listo' : 'días listos'} para guardar.`,
        csv,
        rows,
        rejected,
      };
    }

    const summary = await importMenus(athlete.id, 'csv', rows);
    revalidatePath('/player/nutricion');
    return {
      status: 'done',
      message: `${summary.created} nuevos, ${summary.updated} actualizados, ${summary.unchanged} sin cambios.`,
      rejected,
      summary,
    };
  } catch (error) {
    const estado = fromException(error);
    return { status: 'error', message: estado.message };
  }
}
