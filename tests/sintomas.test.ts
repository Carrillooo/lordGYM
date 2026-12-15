import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Mapa de síntomas: un hueco se guarda como nulo, nunca como cero, y un cero
 * declarado significa «no dolía», no «no se valoró».
 */

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-sintomas-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

describe('registro de síntomas', () => {
  it('guarda nulos donde no hay dato y respeta un cero declarado', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { saveSymptom, symptomHistory, deleteSymptom } = await import('@/lib/services/wellness');
    const { symptomSchema } = await import('@/lib/validation/schemas');

    const account = await registerUser({
      email: 'sintomas@test.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [athlete] = await db().select('athletes', { user_id: account.user.id });

    // Lo mínimo: zona y tipo. Todo lo demás, sin dato.
    const minimo = await saveSymptom(
      athlete.id,
      symptomSchema.parse({ date: '2026-12-14', region: 'pie_derecho', kind: 'calambre' }),
    );
    expect(minimo.intensity).toBeNull();
    expect(minimo.duration_minutes).toBeNull();
    expect(minimo.tingling).toBeNull();
    expect(minimo.weakness).toBeNull();
    expect(minimo.time).toBeNull();

    // Un cero declarado no es lo mismo que un hueco.
    const cero = await saveSymptom(
      athlete.id,
      symptomSchema.parse({
        date: '2026-12-15',
        time: '19:50',
        activity: 'Entrenamiento en pista',
        region: 'muslo_derecho',
        kind: 'calambre',
        intensity: '0',
        durationMinutes: '3',
        onStopping: 'Cambié de postura y cedió',
        tingling: true,
      }),
    );
    expect(cero.intensity).toBe(0);
    expect(cero.duration_minutes).toBe(3);
    expect(cero.tingling).toBe(true);
    // La casilla que nadie marcó queda sin dato, no en «false».
    expect(cero.weakness).toBeNull();

    // La escala llega a 0 y a 10, y rechaza lo que se salga.
    expect(symptomSchema.safeParse({ date: '2026-12-15', region: 'otra', kind: 'dolor', intensity: '10' }).success).toBe(true);
    expect(symptomSchema.safeParse({ date: '2026-12-15', region: 'otra', kind: 'dolor', intensity: '11' }).success).toBe(false);
    expect(symptomSchema.safeParse({ date: '2026-12-15', region: 'rodilla', kind: 'dolor' }).success).toBe(false);

    // Historial, del más reciente al más antiguo.
    const historial = await symptomHistory(athlete.id, 180, '2026-12-15');
    expect(historial.map((row) => row.date)).toEqual(['2026-12-15', '2026-12-14']);

    // Borrar es cosa suya: el de otro jugador no se toca.
    const otra = await registerUser({
      email: 'otro@test.local',
      password: 'contrasena-larga',
      firstName: 'Otro',
      lastName: 'Jugador',
      role: 'athlete',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [otroAthlete] = await db().select('athletes', { user_id: otra.user.id });
    await deleteSymptom(otroAthlete.id, minimo.id);
    expect(await symptomHistory(athlete.id, 180, '2026-12-15')).toHaveLength(2);

    await deleteSymptom(athlete.id, minimo.id);
    expect(await symptomHistory(athlete.id, 180, '2026-12-15')).toHaveLength(1);
  });
});
