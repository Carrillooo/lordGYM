import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { groupByCategory, per10Minutes, rate, shootingAccuracy, stealSuccess, totalOf } from '@/lib/domain/match';
import type { MatchLogRow } from '@/types/db';

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-partidos-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

const base: MatchLogRow = {
  id: 'm1',
  athlete_id: 'a1',
  date: '2026-12-13',
  opponent: 'CP Vic',
  category: 'Juvenil Plata',
  competition: null,
  home: true,
  minutes: null,
  goals: null,
  shots_on_goal: null,
  shot_attempts: null,
  clean_steals: null,
  failed_steals: null,
  fouls: null,
  cards: null,
  rpe: null,
  pain_before: null,
  pain_during: null,
  pain_after: null,
  note: null,
  created_at: '2026-12-13T20:00:00.000Z',
  updated_at: '2026-12-13T20:00:00.000Z',
};

describe('tasas de partido', () => {
  it('no existe tasa sin denominador conocido', () => {
    expect(rate(3, null)).toBeNull();
    expect(rate(null, 10)).toBeNull();
    expect(rate(3, 0)).toBeNull();
    expect(rate(3, 10)).toBeCloseTo(0.3);

    // Sin intentos de tiro no hay acierto, aunque haya tiros a portería.
    expect(shootingAccuracy({ ...base, shots_on_goal: 2, shot_attempts: null })).toBeNull();
    expect(shootingAccuracy({ ...base, shots_on_goal: 2, shot_attempts: 5 })).toBe(40);

    // Robos: hacen falta los dos contadores.
    expect(stealSuccess({ ...base, clean_steals: 4, failed_steals: null })).toBeNull();
    expect(stealSuccess({ ...base, clean_steals: 4, failed_steals: 1 })).toBe(80);
    // Cero intentos en total no es 0 %: es que no hubo denominador.
    expect(stealSuccess({ ...base, clean_steals: 0, failed_steals: 0 })).toBeNull();

    // Sin minutos fiables no hay acciones por minuto.
    expect(per10Minutes(4, null)).toBeNull();
    expect(per10Minutes(4, 40)).toBe(1);
  });

  it('separa categorías y dice sobre cuántos partidos ha podido sumar', () => {
    const matches: MatchLogRow[] = [
      { ...base, id: 'm1', goals: 2, minutes: 30 },
      { ...base, id: 'm2', goals: null, minutes: 25 },
      { ...base, id: 'm3', category: 'Infantil Plata', goals: 5, minutes: 40 },
    ];

    const grupos = groupByCategory(matches);
    expect([...grupos.keys()].sort()).toEqual(['Infantil Plata', 'Juvenil Plata']);
    expect(grupos.get('Juvenil Plata')).toHaveLength(2);

    // Sólo suma los partidos que traen el dato, y lo declara.
    const goles = totalOf(grupos.get('Juvenil Plata')!, 'goals');
    expect(goles).toEqual({ total: 2, covered: 1, matches: 2 });

    // Sin ningún dato, el total es nulo, no cero.
    const tarjetas = totalOf(matches, 'shot_attempts');
    expect(tarjetas.total).toBeNull();
  });
});

describe('guardar partidos', () => {
  it('guarda huecos como nulos y sólo deja tocar los propios', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { saveMatch, saveReview, matchDetail, deleteMatch } = await import('@/lib/services/matches');
    const { matchSchema } = await import('@/lib/validation/schemas');

    const cuenta = await registerUser({
      email: 'partidos@test.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [athlete] = await db().select('athletes', { user_id: cuenta.user.id });

    const match = await saveMatch(
      athlete.id,
      matchSchema.parse({ date: '2026-12-13', opponent: 'CP Vic', goals: '2' }),
    );
    expect(match.goals).toBe(2);
    expect(match.minutes).toBeNull();
    expect(match.shot_attempts).toBeNull();
    expect(match.home).toBeNull();

    // Una revisión por situación: reenviar actualiza, no duplica.
    await saveReview(athlete.id, {
      matchId: match.id,
      phase: 'defensiva',
      situation: '1 contra 1',
      answer: 'Fui a la bola',
    });
    await saveReview(athlete.id, {
      matchId: match.id,
      phase: 'defensiva',
      situation: '1 contra 1',
      answer: 'Cerré la línea en la segunda parte',
    });
    const detalle = await matchDetail(athlete.id, match.id);
    expect(detalle?.reviews).toHaveLength(1);
    expect(detalle?.reviews[0].answer).toContain('segunda parte');

    // El partido de otro no se toca.
    const otra = await registerUser({
      email: 'otro-partidos@test.local',
      password: 'contrasena-larga',
      firstName: 'Otro',
      lastName: 'Jugador',
      role: 'athlete',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [otroAthlete] = await db().select('athletes', { user_id: otra.user.id });
    await expect(deleteMatch(otroAthlete.id, match.id)).rejects.toThrow(/no es tuyo/i);
    await expect(matchDetail(otroAthlete.id, match.id)).resolves.toBeNull();
  });
});
