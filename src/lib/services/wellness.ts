import 'server-only';
import { db } from '@/lib/db';
import { newId } from '@/lib/domain/ids';
import { addDays, nowIso, todayKey } from '@/lib/domain/datetime';
import type { BodyweightLogRow, PainLogRow, SymptomEventRow, WellnessLogRow } from '@/types/db';
import type { z } from 'zod';
import type { bodyweightSchema, painSchema, symptomSchema, wellnessSchema } from '@/lib/validation/schemas';

type WellnessInput = z.infer<typeof wellnessSchema>;
type PainInput = z.infer<typeof painSchema>;
type BodyweightInput = z.infer<typeof bodyweightSchema>;
type SymptomInput = z.infer<typeof symptomSchema>;

/** Check-in diario. Un registro por día: reenviar actualiza en lugar de duplicar. */
export async function saveWellness(athleteId: string, input: WellnessInput): Promise<WellnessLogRow> {
  const [existing] = await db().select('wellness_logs', { athlete_id: athleteId, date: input.date });
  const payload = {
    sleep: input.sleep,
    energy: input.energy,
    stress: input.stress,
    fatigue: input.fatigue,
    soreness: input.soreness,
    motivation: input.motivation,
    note: input.note ?? null,
  };
  if (existing) {
    const updated = await db().update('wellness_logs', existing.id, payload);
    return updated ?? existing;
  }
  const row: WellnessLogRow = {
    id: newId(),
    athlete_id: athleteId,
    date: input.date,
    ...payload,
    created_at: nowIso(),
  };
  await db().insert('wellness_logs', row);
  return row;
}

export async function wellnessHistory(athleteId: string, days = 30, today = todayKey()): Promise<WellnessLogRow[]> {
  return db().select(
    'wellness_logs',
    { athlete_id: athleteId, date: { gte: addDays(today, -days) } },
    { orderBy: { column: 'date' } },
  );
}

export async function wellnessToday(athleteId: string, today = todayKey()): Promise<WellnessLogRow | null> {
  const [row] = await db().select('wellness_logs', { athlete_id: athleteId, date: today });
  return row ?? null;
}

export async function savePain(athleteId: string, input: PainInput): Promise<PainLogRow> {
  const row: PainLogRow = {
    id: newId(),
    athlete_id: athleteId,
    date: input.date,
    body_part: input.bodyPart,
    side: input.side,
    intensity: input.intensity,
    note: input.note ?? null,
    created_at: nowIso(),
  };
  await db().insert('pain_logs', row);
  return row;
}

export async function painHistory(athleteId: string, days = 60, today = todayKey()): Promise<PainLogRow[]> {
  return db().select(
    'pain_logs',
    { athlete_id: athleteId, date: { gte: addDays(today, -days) } },
    { orderBy: { column: 'date', ascending: false } },
  );
}

export async function deletePain(athleteId: string, painId: string): Promise<void> {
  const [row] = await db().select('pain_logs', { id: painId, athlete_id: athleteId });
  if (row) await db().remove('pain_logs', painId);
}

export async function saveBodyweight(athleteId: string, input: BodyweightInput): Promise<BodyweightLogRow> {
  const [existing] = await db().select('bodyweight_logs', { athlete_id: athleteId, date: input.date });
  if (existing) {
    const updated = await db().update('bodyweight_logs', existing.id, { weight_kg: input.weightKg });
    return updated ?? existing;
  }
  const row: BodyweightLogRow = {
    id: newId(),
    athlete_id: athleteId,
    date: input.date,
    weight_kg: input.weightKg,
  };
  await db().insert('bodyweight_logs', row);
  // El peso corporal también se refleja en la ficha deportiva.
  await db().update('athletes', athleteId, { weight_kg: input.weightKg });
  return row;
}

/* --- Mapa de síntomas ---------------------------------------------------- */

/**
 * Guarda un síntoma tal y como apareció.
 *
 * Lo que no se sepa se queda en `null`. Un `0` en intensidad significa «no
 * dolía», que no es lo mismo que «no se valoró».
 */
export async function saveSymptom(athleteId: string, input: SymptomInput): Promise<SymptomEventRow> {
  const row: SymptomEventRow = {
    id: newId(),
    athlete_id: athleteId,
    date: input.date,
    time: input.time ?? null,
    activity: input.activity ?? null,
    region: input.region,
    kind: input.kind,
    intensity: input.intensity ?? null,
    duration_minutes: input.durationMinutes ?? null,
    on_stopping: input.onStopping ?? null,
    tingling: input.tingling ?? null,
    weakness: input.weakness ?? null,
    swelling: input.swelling ?? null,
    footwear: input.footwear ?? null,
    note: input.note ?? null,
    created_at: nowIso(),
  };
  await db().insert('symptom_events', row);
  return row;
}

export async function symptomHistory(athleteId: string, days = 90, today = todayKey()): Promise<SymptomEventRow[]> {
  const rows = await db().select('symptom_events', {
    athlete_id: athleteId,
    date: { gte: addDays(today, -days) },
  });
  return rows.sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));
}

export async function deleteSymptom(athleteId: string, symptomId: string): Promise<void> {
  const [row] = await db().select('symptom_events', { id: symptomId, athlete_id: athleteId });
  if (!row) return;
  await db().remove('symptom_events', symptomId);
}
