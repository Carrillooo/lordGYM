import 'server-only';
import { db } from '@/lib/db';
import { newId } from '@/lib/domain/ids';
import { nowIso } from '@/lib/domain/datetime';
import {
  PENDING_PERMISSIONS,
  blockedExercises,
  type BlockedExercise,
  type ClinicalPermissions,
  type WorkoutItemInput,
} from '@/lib/domain/clinical';
import { ServiceError } from './accounts';
import { getWorkoutDetail } from './workouts';
import type { ClinicalGuidanceRow } from '@/types/db';
import type { z } from 'zod';
import type { clinicalGuidanceSchema } from '@/lib/validation/schemas';

type GuidanceInput = z.infer<typeof clinicalGuidanceSchema>;

export async function guidanceFor(athleteId: string): Promise<ClinicalGuidanceRow | null> {
  const [row] = await db().select('clinical_guidance', { athlete_id: athleteId });
  return row ?? null;
}

/**
 * Permisos vigentes. Sin fila registrada todo queda bloqueado: la ausencia de
 * pauta no es una pauta permisiva.
 */
export function permissionsOf(row: ClinicalGuidanceRow | null): ClinicalPermissions {
  if (!row || row.state !== 'valorada') return PENDING_PERMISSIONS;
  return {
    state: 'valorada',
    maxEffort: row.allows_max_effort,
    heavyStrength: row.allows_heavy_strength,
    plyometrics: row.allows_plyometrics,
    testing: row.allows_testing,
  };
}

export async function permissionsFor(athleteId: string): Promise<ClinicalPermissions> {
  return permissionsOf(await guidanceFor(athleteId));
}

/** Registra la pauta de una consulta real. Sólo el entrenador del jugador. */
export async function saveGuidance(
  coachId: string,
  athleteId: string,
  input: GuidanceInput,
  recordedBy: string,
): Promise<ClinicalGuidanceRow> {
  const [link] = await db().select('coach_athletes', { coach_id: coachId, athlete_id: athleteId, status: 'active' });
  if (!link) throw new ServiceError('Ese jugador no está en tu equipo.');

  const payload = {
    state: input.state,
    assessed_on: input.state === 'valorada' ? (input.assessedOn ?? null) : null,
    professional: input.state === 'valorada' ? (input.professional ?? null) : null,
    allowed: input.allowed ?? null,
    limits: input.limits ?? null,
    not_allowed: input.notAllowed ?? null,
    review_on: input.reviewOn ?? null,
    // Sin pauta no se concede ningún permiso, da igual lo que venga marcado.
    allows_max_effort: input.state === 'valorada' && input.allowsMaxEffort,
    allows_heavy_strength: input.state === 'valorada' && input.allowsHeavyStrength,
    allows_plyometrics: input.state === 'valorada' && input.allowsPlyometrics,
    allows_testing: input.state === 'valorada' && input.allowsTesting,
    recorded_by: recordedBy,
    updated_at: nowIso(),
  };

  const existing = await guidanceFor(athleteId);
  if (existing) {
    const updated = await db().update('clinical_guidance', existing.id, payload);
    return updated ?? { ...existing, ...payload };
  }
  const row: ClinicalGuidanceRow = {
    id: newId(),
    athlete_id: athleteId,
    ...payload,
    created_at: nowIso(),
  };
  await db().insert('clinical_guidance', row);
  return row;
}

/** Ejercicios de un entrenamiento que la pauta del jugador no permite. */
export async function blockedForAthlete(athleteId: string, workoutId: string): Promise<BlockedExercise[]> {
  const detail = await getWorkoutDetail(workoutId);
  if (!detail) return [];
  const items: WorkoutItemInput[] = detail.exercises.map((row) => ({
    exerciseId: row.exercise.id,
    name: row.exercise.name,
    exercise: { category: row.exercise.category, metric_type: row.exercise.metric_type },
    sets: row.sets,
  }));
  return blockedExercises(items, await permissionsFor(athleteId));
}
