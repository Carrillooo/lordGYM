'use server';

import { revalidatePath } from 'next/cache';
import { requireAthleteAction } from '@/lib/auth/guards';
import { importEvents, setEventState, deleteEvent } from '@/lib/services/calendar-events';
import { parseIcs } from '@/lib/calendar/ics';
import type { CalendarImportState } from './import-state';
import { parseCalendarCsv } from '@/lib/calendar/csv';
import { addDays, todayKey } from '@/lib/domain/datetime';
import { fromException, type ActionState, errorState, successState } from './state';
import type { CalendarEventState } from '@/types/db';


const MAX_BYTES = 2 * 1024 * 1024;
/** Hasta dónde se expanden las repeticiones: un curso por delante. */
const VENTANA_DIAS = 400;

/**
 * Importa un calendario, en dos pasos: primero se ve qué entra y qué se
 * rechaza, y sólo al confirmar se escribe.
 *
 * El contenido del fichero son datos, nunca instrucciones.
 */
export async function importCalendarAction(
  _prev: CalendarImportState,
  formData: FormData,
): Promise<CalendarImportState> {
  try {
    const { athlete } = await requireAthleteAction();

    let text = String(formData.get('text') ?? '');
    let format = (String(formData.get('format') ?? '') || null) as 'ics' | 'csv' | null;

    const file = formData.get('file');
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return { status: 'error', message: 'El fichero pasa de 2 MB. Expórtalo por temporada.' };
      }
      text = await file.text();
      if (!format) format = file.name.toLowerCase().endsWith('.ics') ? 'ics' : 'csv';
    }
    if (text.trim() === '') return { status: 'error', message: 'Pega el calendario o elige un fichero.' };
    if (!format) format = text.includes('BEGIN:VCALENDAR') ? 'ics' : 'csv';

    const ventana = addDays(todayKey(), VENTANA_DIAS);
    const leido =
      format === 'ics'
        ? parseIcs(text, ventana)
        : (() => {
            const resultado = parseCalendarCsv(text);
            return { events: resultado.events, rejected: resultado.rejected };
          })();

    if (formData.get('confirm') !== 'si') {
      if (leido.events.length === 0) {
        return {
          status: 'error',
          message:
            format === 'ics'
              ? 'No se ha podido leer ningún evento del calendario.'
              : 'No hay ninguna fila aprovechable. Revisa las columnas «fecha» y «titulo».',
          text,
          format,
          events: leido.events,
          rejected: leido.rejected,
        };
      }
      return {
        status: 'preview',
        message: `${leido.events.length} ${leido.events.length === 1 ? 'evento listo' : 'eventos listos'} para guardar.`,
        text,
        format,
        events: leido.events,
        rejected: leido.rejected,
      };
    }

    const summary = await importEvents(athlete.id, format, leido.events);
    revalidatePath('/player/calendario');
    const partes = [
      `${summary.created} nuevos`,
      `${summary.updated} actualizados`,
      `${summary.unchanged} sin cambios`,
    ];
    if (summary.preserved > 0) partes.push(`${summary.preserved} ya completados, sin tocar`);
    if (summary.cancelled > 0) partes.push(`${summary.cancelled} cancelados`);

    return { status: 'done', message: `${partes.join(', ')}.`, rejected: leido.rejected, summary };
  } catch (error) {
    return { status: 'error', message: fromException(error).message };
  }
}

export async function setEventStateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const estado = String(formData.get('state') ?? '') as CalendarEventState;
    const validos: CalendarEventState[] = ['propuesto', 'confirmado', 'completado', 'omitido', 'bloqueado'];
    if (!validos.includes(estado)) return errorState('Estado no válido.');
    await setEventState(athlete.id, String(formData.get('eventId') ?? ''), estado);
    revalidatePath('/player/calendario');
    return successState('Actualizado.');
  } catch (error) {
    return fromException(error);
  }
}

export async function deleteEventAction(formData: FormData): Promise<void> {
  const { athlete } = await requireAthleteAction();
  await deleteEvent(athlete.id, String(formData.get('eventId') ?? ''));
  revalidatePath('/player/calendario');
}
