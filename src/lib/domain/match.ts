/**
 * Cálculos de partido.
 *
 * Regla única y dura: **una tasa sólo existe si se conoce su denominador**. Sin
 * minutos fiables no hay robos por minuto; sin intentos de tiro no hay acierto.
 * Devolver 0 en esos casos sería inventarse un rendimiento malo.
 *
 * Tampoco se comparan partidos de categorías distintas: un cambio de categoría
 * no es una caída de rendimiento.
 */

import type { MatchLogRow, MatchPhase } from '@/types/db';

/** Una tasa, o `null` si falta el dato o el denominador es cero. */
export function rate(numerator: number | null, denominator: number | null): number | null {
  if (numerator === null || denominator === null) return null;
  if (denominator <= 0) return null;
  return numerator / denominator;
}

/** Porcentaje de acierto de tiro. `null` sin intentos conocidos. */
export function shootingAccuracy(match: Pick<MatchLogRow, 'shots_on_goal' | 'shot_attempts'>): number | null {
  const value = rate(match.shots_on_goal, match.shot_attempts);
  return value === null ? null : Math.round(value * 100);
}

/** Robos limpios sobre el total de intentos. `null` si falta alguno. */
export function stealSuccess(match: Pick<MatchLogRow, 'clean_steals' | 'failed_steals'>): number | null {
  if (match.clean_steals === null || match.failed_steals === null) return null;
  const total = match.clean_steals + match.failed_steals;
  if (total <= 0) return null;
  return Math.round((match.clean_steals / total) * 100);
}

/** Acciones por cada 10 minutos jugados. `null` sin minutos fiables. */
export function per10Minutes(count: number | null, minutes: number | null): number | null {
  const value = rate(count, minutes);
  return value === null ? null : Math.round(value * 10 * 10) / 10;
}

/**
 * Agrupa partidos por categoría.
 *
 * Sirve para no promediar un Infantil con un Juvenil y llamarlo «evolución».
 */
export function groupByCategory(matches: readonly MatchLogRow[]): Map<string, MatchLogRow[]> {
  const grupos = new Map<string, MatchLogRow[]>();
  for (const match of matches) {
    const clave = match.category?.trim() || 'Sin categoría';
    const lista = grupos.get(clave);
    if (lista) lista.push(match);
    else grupos.set(clave, [match]);
  }
  return grupos;
}

/**
 * Totales de un conjunto de partidos, contando sólo los que traen el dato.
 *
 * `covered` dice sobre cuántos partidos se ha podido sumar, para que la
 * pantalla pueda decir «3 de 7 partidos» en vez de dar un total engañoso.
 */
export function totalOf(
  matches: readonly MatchLogRow[],
  field: 'goals' | 'minutes' | 'clean_steals' | 'failed_steals' | 'shot_attempts' | 'shots_on_goal',
): { total: number | null; covered: number; matches: number } {
  const valores = matches.map((match) => match[field]).filter((value): value is number => value !== null);
  return {
    total: valores.length === 0 ? null : valores.reduce((a, b) => a + b, 0),
    covered: valores.length,
    matches: matches.length,
  };
}

export interface ReviewPrompt {
  phase: MatchPhase;
  situation: string;
  question: string;
}

/**
 * Las cinco preguntas del manual (documento 05).
 *
 * Son consignas técnicas propuestas, no datos medidos, y no emiten ningún
 * dictamen arbitral: la regla aplicable se revisa con el entrenador.
 */
export const REVIEW_PROMPTS: ReviewPrompt[] = [
  {
    phase: 'defensiva',
    situation: '1 contra 1',
    question: '¿He cerrado la línea hacia portería o he ido directamente a la bola?',
  },
  {
    phase: 'defensiva',
    situation: 'Amago rival',
    question: '¿He reaccionado antes de que el atacante comprometiera su dirección?',
  },
  {
    phase: 'defensiva',
    situation: 'Presión con ayuda',
    question: '¿Conocía la posición del compañero y la línea de pase?',
  },
  {
    phase: 'defensiva',
    situation: 'Robo fallido',
    question: '¿Perdí mi posición, cometí falta o recuperé la cobertura?',
  },
  {
    phase: 'ofensiva',
    situation: 'Ataque',
    question: '¿Seleccioné bien el tiro, estaba equilibrado y había una opción de pase mejor?',
  },
];
