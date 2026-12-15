/**
 * Clasificación de eventos importados y reglas de día de partido.
 *
 * Módulo puro. Lo que adivina es una **propuesta**: el evento entra como
 * `propuesto` y hace falta confirmarlo a mano. Nada se da por bueno sólo
 * porque el título lo sugiera.
 */

import { addDays } from '@/lib/domain/datetime';
import type { CalendarEventKind } from '@/types/db';

const PARTIDO = /\b(partido|match|jornada|liga|copa|vs\.?|contra)\b/i;
const ENTRENO = /\b(entren|training|pista|pabell[oó]n|gimnasio|sesi[oó]n)\b/i;
const COLEGIO = /\b(colegio|clase|examen|escuela|instituto|sek|tutor[ií]a)\b/i;

/** Tipo propuesto a partir del título. Ante la duda, `otro`. */
export function guessKind(title: string, location: string | null = null): CalendarEventKind {
  const texto = `${title} ${location ?? ''}`;
  if (PARTIDO.test(texto)) return 'partido';
  if (ENTRENO.test(texto)) return 'entrenamiento';
  if (COLEGIO.test(texto)) return 'colegio';
  return 'otro';
}

export interface MatchDayNote {
  date: string;
  /** 0 = día de partido, -1 = víspera, 1 = día siguiente. */
  offset: number;
  label: string;
}

/**
 * Marcas MD, MD-1 y MD+1 alrededor de los partidos **confirmados**.
 *
 * Un partido propuesto no mueve nada: hasta que no está confirmado, no hay
 * día de partido del que colgar una víspera.
 */
export function matchDayNotes(
  partidos: readonly { date: string; state: string; cancelled: boolean }[],
): MatchDayNote[] {
  const notas = new Map<string, MatchDayNote>();
  for (const partido of partidos) {
    if (partido.cancelled) continue;
    if (partido.state !== 'confirmado' && partido.state !== 'completado') continue;
    poner(notas, partido.date, 0, 'MD · día de partido');
    poner(notas, addDays(partido.date, -1), -1, 'MD-1 · víspera');
    poner(notas, addDays(partido.date, 1), 1, 'MD+1 · día después');
  }
  return [...notas.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** El día de partido manda sobre la víspera si coinciden dos partidos seguidos. */
function poner(notas: Map<string, MatchDayNote>, date: string, offset: number, label: string): void {
  const actual = notas.get(date);
  if (actual && Math.abs(actual.offset) <= Math.abs(offset)) return;
  notas.set(date, { date, offset, label });
}

export interface Overlap {
  a: string;
  b: string;
}

/**
 * Pares de eventos que se pisan en el tiempo.
 *
 * No se resuelve nada automáticamente: se avisa y decide la persona.
 */
export function findOverlaps(
  eventos: readonly { id: string; starts_at: string; ends_at: string | null; all_day: boolean; cancelled: boolean }[],
): Overlap[] {
  const conHora = eventos
    .filter((evento) => !evento.all_day && !evento.cancelled && evento.ends_at !== null)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  const solapes: Overlap[] = [];
  for (let i = 0; i < conHora.length; i += 1) {
    for (let j = i + 1; j < conHora.length; j += 1) {
      if (conHora[j].starts_at >= conHora[i].ends_at!) break;
      solapes.push({ a: conHora[i].id, b: conHora[j].id });
    }
  }
  return solapes;
}
