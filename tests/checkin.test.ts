import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Check-in diario en la escala 0–10 del manual (documento 05).
 *
 * Lo que se comprueba aquí es sobre todo lo que NO debe pasar: que un registro
 * viejo de 1 a 5 no se cuele como si fuera de 0 a 10, que un hueco no se
 * convierta en un cero, y que el dolor de cada zona siga separado.
 */

let carpeta: string;

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'lordgym-checkin-'));
  process.env.LORDGYM_DB_DRIVER = 'local';
  process.env.LORDGYM_DATA_FILE = join(carpeta, 'db.json');
});

afterEach(() => {
  rmSync(carpeta, { recursive: true, force: true });
});

async function jugador() {
  const { db } = await import('@/lib/db');
  const { newId } = await import('@/lib/domain/ids');
  const { nowIso } = await import('@/lib/domain/datetime');
  const userId = newId();
  const athleteId = newId();
  await db().insert('users', {
    id: userId,
    email: 'prueba@lordgym.app',
    password_hash: 'x',
    created_at: nowIso(),
  });
  await db().insert('athletes', {
    id: athleteId,
    user_id: userId,
    sport: null,
    position: null,
    team_name: null,
    height_cm: null,
    weight_kg: null,
    laterality: null,
    goals: null,
    injuries: null,
    notes: null,
    created_at: nowIso(),
  });
  return athleteId;
}

describe('check-in 0–10', () => {
  it('guarda como nulo lo que no se midió, no como cero', async () => {
    const { saveWellness, wellnessToday } = await import('@/lib/services/wellness');
    const athleteId = await jugador();

    await saveWellness(athleteId, {
      date: '2026-12-15',
      sleepHours: 5.5,
      sleep: 4,
      energy: undefined,
      fatigue: 7,
      painFootLeft: 0,
      painFootRight: 6,
      painThighRight: undefined,
      cramp: true,
      note: undefined,
    });

    const row = await wellnessToday(athleteId, '2026-12-15');
    expect(row).not.toBeNull();
    expect(row?.scale).toBe('0-10');
    expect(row?.sleep_hours).toBe(5.5);
    expect(row?.energy).toBeNull();
    // Un 0 de dolor es un dato («no me dolía»); un nulo es «no lo apunté».
    expect(row?.pain_foot_left).toBe(0);
    expect(row?.pain_foot_right).toBe(6);
    expect(row?.pain_thigh_right).toBeNull();
    expect(row?.cramp).toBe(true);
  });

  it('un registro de la escala vieja se lee como 1–5 y no entra en las medias', async () => {
    const { db } = await import('@/lib/db');
    const { newId } = await import('@/lib/domain/ids');
    const { nowIso } = await import('@/lib/domain/datetime');
    const { wellnessHistory, saveWellness } = await import('@/lib/services/wellness');
    const athleteId = await jugador();

    // Fila tal y como la dejó la versión anterior: sin `scale` ni columnas nuevas.
    await db().insert('wellness_logs', {
      id: newId(),
      athlete_id: athleteId,
      date: '2026-12-10',
      sleep: 4,
      energy: 4,
      stress: 2,
      fatigue: 2,
      soreness: 2,
      motivation: 5,
      note: null,
      created_at: nowIso(),
    } as never);

    await saveWellness(athleteId, { date: '2026-12-15', fatigue: 8, note: undefined });

    const history = await wellnessHistory(athleteId, 30, '2026-12-15');
    expect(history).toHaveLength(2);
    const vieja = history.find((row) => row.date === '2026-12-10');
    const nueva = history.find((row) => row.date === '2026-12-15');
    expect(vieja?.scale).toBe('1-5');
    expect(vieja?.sleep_hours).toBeNull();
    expect(vieja?.cramp).toBeNull();
    expect(nueva?.scale).toBe('0-10');

    // La media de fatiga sólo cuenta la fila de 0–10: 8, no (2+8)/2 = 5.
    const { athleteOverview } = await import('@/lib/services/progress');
    const overview = await athleteOverview(athleteId, '2026-12-15');
    expect(overview.avgFatigue).toBe(8);
  });

  it('actualizar el día lo pasa a 0–10 sin tocar las medidas viejas', async () => {
    const { db } = await import('@/lib/db');
    const { newId } = await import('@/lib/domain/ids');
    const { nowIso } = await import('@/lib/domain/datetime');
    const { saveWellness, wellnessToday } = await import('@/lib/services/wellness');
    const athleteId = await jugador();

    await db().insert('wellness_logs', {
      id: newId(),
      athlete_id: athleteId,
      date: '2026-12-15',
      sleep: 4,
      energy: 4,
      stress: 2,
      fatigue: 2,
      soreness: 3,
      motivation: 5,
      note: null,
      created_at: nowIso(),
    } as never);

    await saveWellness(athleteId, { date: '2026-12-15', sleep: 7, fatigue: 6, note: undefined });

    const row = await wellnessToday(athleteId, '2026-12-15');
    expect(row?.scale).toBe('0-10');
    expect(row?.sleep).toBe(7);
    expect(row?.fatigue).toBe(6);
    // Las columnas de la escala vieja siguen donde estaban: la migración es
    // reversible porque no se borra ni se convierte nada.
    expect(row?.stress).toBe(2);
    expect(row?.soreness).toBe(3);
    expect(row?.motivation).toBe(5);
    // Y no hay una sola fila duplicada para el mismo día.
    expect(await db().select('wellness_logs', { athlete_id: athleteId })).toHaveLength(1);
  });

  it('no deja guardar un check-in sin ningún dato', async () => {
    const { wellnessSchema } = await import('@/lib/validation/schemas');
    const vacio = wellnessSchema.safeParse({ date: '2026-12-15' });
    expect(vacio.success).toBe(false);
  });
});
