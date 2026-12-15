import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Carga sRPE: un valor ausente se guarda como nulo, no como cero.
 *
 * Una semana sin sesiones registradas no es una semana de descarga, y una
 * sesión sin minutos ni RPE no aporta «0 AU»: aporta nada.
 */

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-carga-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

describe('carga semanal', () => {
  it('distingue «sin datos» de cero', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { athleteOverview } = await import('@/lib/services/progress');
    const { todayKey, nowIso } = await import('@/lib/domain/datetime');
    const { newId } = await import('@/lib/domain/ids');

    const account = await registerUser({
      email: 'carga@test.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [athlete] = await db().select('athletes', { user_id: account.user.id });
    const today = todayKey();

    // Sin sesiones: la carga es desconocida, no cero.
    const vacio = await athleteOverview(athlete.id, today);
    expect(vacio.weeklyLoadAu).toBeNull();
    expect(vacio.weeklyLoadCoverage).toEqual({ withLoad: 0, sessions: 0 });
    expect(vacio.acwr).toBeNull();

    const sesion = (loadAu: number | null) => ({
      id: newId(),
      athlete_id: athlete.id,
      assignment_id: null,
      workout_id: 'workout-pista',
      status: 'completed' as const,
      started_at: nowIso(),
      completed_at: nowIso(),
      duration_seconds: 75 * 60,
      session_rpe: loadAu === null ? null : 5,
      feeling: null,
      fatigue: null,
      soreness: null,
      comment: null,
      total_volume_kg: 0,
      training_load_au: loadAu,
    });

    // Una sesión entrenada pero sin RPE registrado: sigue sin saberse la carga.
    await db().insert('workout_sessions', sesion(null));
    const sinRpe = await athleteOverview(athlete.id, today);
    expect(sinRpe.weeklyLoadAu).toBeNull();
    expect(sinRpe.weeklyLoadCoverage).toEqual({ withLoad: 0, sessions: 1 });

    // Con RPE: 75 minutos × 5 = 375 unidades arbitrarias.
    await db().insert('workout_sessions', sesion(375));
    const conRpe = await athleteOverview(athlete.id, today);
    expect(conRpe.weeklyLoadAu).toBe(375);
    expect(conRpe.weeklyLoadCoverage).toEqual({ withLoad: 1, sessions: 2 });
  });
});
