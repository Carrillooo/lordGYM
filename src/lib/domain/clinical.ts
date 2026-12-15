/**
 * Estado clínico y permisos de actividad.
 *
 * Mientras un jugador tenga una valoración pendiente, la aplicación NO programa
 * esfuerzos máximos, fuerza exigente, pliometría ni tests. Los síntomas que
 * motivan esa espera son del jugador y viven en su cuenta, no en el código.
 *
 * Reglas que este módulo hace cumplir:
 *  - Por defecto, sin pauta registrada, el estado es `pendiente` y los cuatro
 *    permisos son `false`. La ausencia de datos nunca se interpreta como permiso.
 *  - Una casilla marcada por el propio jugador no sustituye la valoración: la
 *    pauta la registra el entrenador con fecha y profesional (ver
 *    `services/clinical.ts`).
 *  - Esto no es un diagnóstico ni una autorización médica. La aplicación sólo
 *    refleja lo que un profesional ya ha dicho.
 *
 * Módulo puro: sin acceso a base de datos, para poder probarlo entero.
 */

import type { ExerciseCategory, MetricType, SetType } from '@/types/db';

/** Tipos de exigencia que quedan bloqueados mientras no haya pauta. */
export type ClinicalDemand = 'pliometria' | 'esfuerzo_maximo' | 'fuerza_exigente' | 'test';

export type ClinicalState = 'pendiente' | 'valorada';

export interface ClinicalPermissions {
  state: ClinicalState;
  /** Esfuerzos máximos o casi máximos (RPE 9-10, series tope, AMRAP, sprints). */
  maxEffort: boolean;
  /** Fuerza con carga externa prescrita. */
  heavyStrength: boolean;
  /** Saltos, multisaltos, pliometría. */
  plyometrics: boolean;
  /** Tests físicos y mediciones de rendimiento. */
  testing: boolean;
}

/** Lo que vale mientras no exista una pauta: nada exigente está permitido. */
export const PENDING_PERMISSIONS: ClinicalPermissions = {
  state: 'pendiente',
  maxEffort: false,
  heavyStrength: false,
  plyometrics: false,
  testing: false,
};

export const DEMAND_LABEL: Record<ClinicalDemand, string> = {
  pliometria: 'pliometría',
  esfuerzo_maximo: 'esfuerzo máximo',
  fuerza_exigente: 'fuerza exigente',
  test: 'test físico',
};

/** Categorías que siempre se pueden hacer: no cargan ni piden máximos. */
const SIEMPRE_PERMITIDAS: ReadonlySet<ExerciseCategory> = new Set<ExerciseCategory>([
  'movilidad',
  'prevencion',
  'rehabilitacion',
]);

export interface SetDemandInput {
  set_type: SetType;
  target_rpe: number | null;
  target_weight_kg: number | null;
  target_percent_1rm: number | null;
}

export interface ExerciseDemandInput {
  category: ExerciseCategory;
  metric_type: MetricType;
}

/**
 * Qué exigencias plantea un ejercicio con sus series prescritas.
 *
 * Se mira el ejercicio y la prescripción, no el nombre: una sentadilla sin
 * carga ni RPE alto no es «fuerza exigente», y la misma sentadilla a 80 kg sí.
 */
export function demandsOf(exercise: ExerciseDemandInput, sets: readonly SetDemandInput[] = []): ClinicalDemand[] {
  const found = new Set<ClinicalDemand>();

  if (exercise.category === 'pliometria') found.add('pliometria');
  if (exercise.category === 'velocidad' || exercise.category === 'agilidad') found.add('esfuerzo_maximo');

  const libre = SIEMPRE_PERMITIDAS.has(exercise.category);

  for (const set of sets) {
    const cargado = set.target_weight_kg !== null || set.target_percent_1rm !== null;
    if (!libre && exercise.metric_type === 'strength' && cargado) found.add('fuerza_exigente');

    const casiMaximo =
      set.set_type === 'top_set' ||
      set.set_type === 'amrap' ||
      set.set_type === 'drop_set' ||
      (set.target_rpe !== null && set.target_rpe >= 9) ||
      (set.target_percent_1rm !== null && set.target_percent_1rm >= 85);
    if (!libre && casiMaximo) found.add('esfuerzo_maximo');
  }

  return [...found];
}

/** ¿La pauta registrada permite esta exigencia? */
export function allows(permissions: ClinicalPermissions, demand: ClinicalDemand): boolean {
  switch (demand) {
    case 'pliometria':
      return permissions.plyometrics;
    case 'esfuerzo_maximo':
      return permissions.maxEffort;
    case 'fuerza_exigente':
      return permissions.heavyStrength;
    case 'test':
      return permissions.testing;
  }
}

export interface BlockedExercise {
  exerciseId: string;
  name: string;
  demands: ClinicalDemand[];
}

export interface WorkoutItemInput {
  exerciseId: string;
  name: string;
  exercise: ExerciseDemandInput;
  sets: readonly SetDemandInput[];
}

/** Ejercicios de un entrenamiento que la pauta actual no permite. */
export function blockedExercises(
  items: readonly WorkoutItemInput[],
  permissions: ClinicalPermissions,
): BlockedExercise[] {
  const blocked: BlockedExercise[] = [];
  for (const item of items) {
    const demands = demandsOf(item.exercise, item.sets).filter((demand) => !allows(permissions, demand));
    if (demands.length > 0) blocked.push({ exerciseId: item.exerciseId, name: item.name, demands });
  }
  return blocked;
}

/** Frase para el usuario. Nunca afirma un diagnóstico ni autoriza nada. */
export function blockedMessage(blocked: readonly BlockedExercise[]): string {
  if (blocked.length === 0) return '';
  const motivos = [...new Set(blocked.flatMap((item) => item.demands))].map((demand) => DEMAND_LABEL[demand]);
  const nombres = blocked.map((item) => item.name).join(', ');
  return `Con la valoración pendiente no se programa ${motivos.join(', ')}. Queda fuera: ${nombres}.`;
}
