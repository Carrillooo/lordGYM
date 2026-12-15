import 'server-only';
import { db } from '@/lib/db';
import { newId } from '@/lib/domain/ids';
import { nowIso } from '@/lib/domain/datetime';
import { guessKind } from '@/lib/calendar/classify';
import { permissionsFor } from './clinical';
import { ServiceError } from './accounts';
import type { ParsedEvent } from '@/lib/calendar/ics';
import type { CalendarEventKind, CalendarEventRow, CalendarEventState } from '@/types/db';

export interface CalendarImportSummary {
  created: number;
  updated: number;
  unchanged: number;
  /** Eventos ya completados que la importación ha respetado sin tocar. */
  preserved: number;
  cancelled: number;
}

export interface ImportableEvent extends ParsedEvent {
  kind?: CalendarEventKind | null;
}

/**
 * Importa eventos de forma idempotente por `(athlete_id, source, external_id)`.
 *
 * Tres reglas:
 *  - Un evento ya `completado` no se pisa. Lo que pasó, pasó.
 *  - Una cancelación marca `cancelled`, no borra la fila: así se ve que ese
 *    día había algo y se anuló.
 *  - Todo lo nuevo entra como `propuesto`. Confirmar es decisión de la
 *    persona, no del fichero.
 */
export async function importEvents(
  athleteId: string,
  source: string,
  events: readonly ImportableEvent[],
): Promise<CalendarImportSummary> {
  const resumen: CalendarImportSummary = { created: 0, updated: 0, unchanged: 0, preserved: 0, cancelled: 0 };
  if (events.length === 0) return resumen;

  const existentes = await db().select('calendar_events', { athlete_id: athleteId, source });
  const porClave = new Map(existentes.map((row) => [row.external_id, row]));

  for (const evento of events) {
    const kind = evento.kind ?? guessKind(evento.title, evento.location);
    const existente = porClave.get(evento.externalId);

    if (!existente) {
      await db().insert('calendar_events', {
        id: newId(),
        athlete_id: athleteId,
        source,
        external_id: evento.externalId,
        kind,
        state: 'propuesto' as CalendarEventState,
        title: evento.title,
        location: evento.location,
        starts_at: evento.startsAt,
        ends_at: evento.endsAt,
        all_day: evento.allDay,
        date: evento.date,
        cancelled: evento.cancelled,
        note: null,
        created_at: nowIso(),
        updated_at: nowIso(),
      });
      resumen.created += 1;
      if (evento.cancelled) resumen.cancelled += 1;
      continue;
    }

    // Lo completado es historia: la importación no lo reescribe.
    if (existente.state === 'completado') {
      resumen.preserved += 1;
      continue;
    }

    const cambios = {
      title: evento.title,
      location: evento.location,
      starts_at: evento.startsAt,
      ends_at: evento.endsAt,
      all_day: evento.allDay,
      date: evento.date,
      cancelled: evento.cancelled,
    };
    const igual = (Object.keys(cambios) as (keyof typeof cambios)[]).every(
      (campo) => existente[campo] === cambios[campo],
    );
    if (igual) {
      resumen.unchanged += 1;
      continue;
    }

    await db().update('calendar_events', existente.id, { ...cambios, updated_at: nowIso() });
    resumen.updated += 1;
    if (evento.cancelled && !existente.cancelled) resumen.cancelled += 1;
  }

  return resumen;
}

export async function eventsBetween(athleteId: string, from: string, to: string): Promise<CalendarEventRow[]> {
  const rows = await db().select('calendar_events', { athlete_id: athleteId, date: { gte: from, lte: to } });
  return rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/**
 * Si no hay ni una fila, es que nunca se importó nada.
 *
 * No es lo mismo que «esta semana no hay eventos», y la pantalla lo dice de
 * otra manera.
 */
export async function hasAnyEvent(athleteId: string): Promise<boolean> {
  const [row] = await db().select('calendar_events', { athlete_id: athleteId }, { limit: 1 });
  return Boolean(row);
}

export async function setEventState(
  athleteId: string,
  eventId: string,
  state: CalendarEventState,
): Promise<CalendarEventRow> {
  const [evento] = await db().select('calendar_events', { id: eventId, athlete_id: athleteId });
  if (!evento) throw new ServiceError('Ese evento no es tuyo.');

  // La pauta clínica manda: un partido o un entreno exigente no se confirma
  // mientras la valoración siga pendiente.
  if (state === 'confirmado' && evento.kind === 'partido') {
    const permisos = await permissionsFor(athleteId);
    if (permisos.state !== 'valorada') {
      throw new ServiceError(
        'Con la valoración pendiente, un partido no se confirma aquí. La aplicación no autoriza a competir.',
      );
    }
  }

  const updated = await db().update('calendar_events', eventId, { state, updated_at: nowIso() });
  return updated ?? { ...evento, state };
}

export async function deleteEvent(athleteId: string, eventId: string): Promise<void> {
  const [evento] = await db().select('calendar_events', { id: eventId, athlete_id: athleteId });
  if (!evento) throw new ServiceError('Ese evento no es tuyo.');
  await db().remove('calendar_events', eventId);
}
