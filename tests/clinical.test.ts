import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Puerta clínica: mientras la valoración esté pendiente, la aplicación no
 * programa esfuerzos máximos, fuerza exigente, pliometría ni tests.
 */

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-clinical-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

const SET = {
  set_type: 'normal' as const,
  target_reps: 6,
  target_weight_kg: null,
  target_percent_1rm: null,
  target_rpe: null,
  target_rir: null,
  target_duration_seconds: null,
  target_distance_m: null,
  target_velocity_ms: null,
  rest_seconds: 120,
  notes: null,
};

describe('clasificación de exigencia', () => {
  it('distingue lo que carga de lo que no', async () => {
    const { demandsOf, PENDING_PERMISSIONS, allows } = await import('@/lib/domain/clinical');

    // Sentadilla sin carga prescrita: no es fuerza exigente.
    expect(demandsOf({ category: 'pierna', metric_type: 'strength' }, [SET])).toEqual([]);

    // La misma sentadilla a 80 kg sí lo es.
    expect(demandsOf({ category: 'pierna', metric_type: 'strength' }, [{ ...SET, target_weight_kg: 80 }])).toEqual([
      'fuerza_exigente',
    ]);

    // Un porcentaje de 1RM también cuenta como carga.
    expect(
      demandsOf({ category: 'pecho', metric_type: 'strength' }, [{ ...SET, target_percent_1rm: 70 }]),
    ).toContain('fuerza_exigente');

    // Pliometría por categoría, aunque no lleve carga.
    expect(demandsOf({ category: 'pliometria', metric_type: 'jump' }, [SET])).toEqual(['pliometria']);

    // Velocidad y agilidad son esfuerzo máximo por naturaleza.
    expect(demandsOf({ category: 'velocidad', metric_type: 'distance' }, [SET])).toEqual(['esfuerzo_maximo']);

    // RPE 9, serie tope y AMRAP son casi máximos.
    expect(demandsOf({ category: 'core', metric_type: 'bodyweight' }, [{ ...SET, target_rpe: 9 }])).toEqual([
      'esfuerzo_maximo',
    ]);
    expect(demandsOf({ category: 'core', metric_type: 'bodyweight' }, [{ ...SET, set_type: 'amrap' }])).toEqual([
      'esfuerzo_maximo',
    ]);

    // Movilidad, prevención y rehabilitación nunca se bloquean.
    for (const category of ['movilidad', 'prevencion', 'rehabilitacion'] as const) {
      expect(
        demandsOf({ category, metric_type: 'strength' }, [{ ...SET, target_weight_kg: 40, target_rpe: 9 }]),
      ).toEqual([]);
    }

    // Sin pauta no se permite ninguna de las cuatro exigencias.
    for (const demand of ['pliometria', 'esfuerzo_maximo', 'fuerza_exigente', 'test'] as const) {
      expect(allows(PENDING_PERMISSIONS, demand)).toBe(false);
    }
  });
});

describe('la puerta clínica frena la asignación', () => {
  it('bloquea mientras está pendiente y abre sólo lo que autoriza la pauta', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { requestLink, respondToLink, pendingRequests } = await import('@/lib/services/roster');
    const { createExercise } = await import('@/lib/services/exercises');
    const { createWorkout, addExerciseToWorkout, replaceSets } = await import('@/lib/services/workouts');
    const { assignWorkout } = await import('@/lib/services/assignments');
    const { saveGuidance, permissionsFor, blockedForAthlete } = await import('@/lib/services/clinical');
    const { todayKey } = await import('@/lib/domain/datetime');

    const coachAccount = await registerUser({
      email: 'josep@clinical.local',
      password: 'contrasena-larga',
      firstName: 'Josep',
      lastName: 'Sobervia',
      role: 'coach',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const athleteAccount = await registerUser({
      email: 'adrian@clinical.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [coach] = await db().select('coaches', { user_id: coachAccount.user.id });
    const [athlete] = await db().select('athletes', { user_id: athleteAccount.user.id });

    await requestLink(athlete.id, coach.coach_code);
    const [request] = await pendingRequests(coach.id);
    await respondToLink(coach.id, request.link.id, 'active');

    // Sin fila registrada, el estado es pendiente y nada está permitido.
    const inicial = await permissionsFor(athlete.id);
    expect(inicial.state).toBe('pendiente');
    expect(inicial.heavyStrength).toBe(false);

    const squat = await createExercise(coach.id, {
      name: 'Sentadilla con barra',
      category: 'pierna',
      metricType: 'strength',
      muscles: ['Cuádriceps'],
      equipment: ['Barra'],
      movementType: undefined,
      description: undefined,
      technique: undefined,
      videoUrl: undefined,
      imageUrl: undefined,
    });
    const workout = await createWorkout(coach.id, {
      name: 'Bloque A',
      description: undefined,
      goal: undefined,
      estimatedMinutes: 60,
      level: 'intermedio',
      category: undefined,
      isTemplate: false,
    });
    const workoutExerciseId = await addExerciseToWorkout(workout.id, squat.id);
    await replaceSets(workout.id, workoutExerciseId, [{ ...SET, set_index: 1, target_weight_kg: 60 }]);

    const bloqueados = await blockedForAthlete(athlete.id, workout.id);
    expect(bloqueados.map((item) => item.name)).toEqual(['Sentadilla con barra']);
    expect(bloqueados[0].demands).toContain('fuerza_exigente');

    const today = todayKey();
    const asignar = () =>
      assignWorkout(coach.id, {
        workoutId: workout.id,
        athleteIds: [athlete.id],
        scheduledDate: today,
        scheduledTime: undefined,
        notes: undefined,
      });

    await expect(asignar()).rejects.toThrow(/fuerza exigente/i);
    expect(await db().select('assignments', { athlete_id: athlete.id })).toHaveLength(0);

    // Marcar «valorada» sin desbloquear nada no concede permisos.
    await saveGuidance(
      coach.id,
      athlete.id,
      {
        state: 'valorada',
        assessedOn: today,
        professional: 'Medicina deportiva',
        allowed: 'Actividad habitual sin dolor',
        limits: undefined,
        notAllowed: undefined,
        reviewOn: undefined,
        allowsMaxEffort: false,
        allowsHeavyStrength: false,
        allowsPlyometrics: false,
        allowsTesting: false,
      },
      'Josep Sobervia',
    );
    await expect(asignar()).rejects.toThrow(/fuerza exigente/i);

    // Con la fuerza autorizada, la asignación pasa.
    await saveGuidance(
      coach.id,
      athlete.id,
      {
        state: 'valorada',
        assessedOn: today,
        professional: 'Medicina deportiva',
        allowed: 'Fuerza con progresión lenta',
        limits: 'Sin saltos',
        notAllowed: 'Pliometría',
        reviewOn: undefined,
        allowsMaxEffort: false,
        allowsHeavyStrength: true,
        allowsPlyometrics: false,
        allowsTesting: false,
      },
      'Josep Sobervia',
    );
    const asignaciones = await asignar();
    expect(asignaciones).toHaveLength(1);

    // La pauta no se duplica: una fila por jugador.
    expect(await db().select('clinical_guidance', { athlete_id: athlete.id })).toHaveLength(1);

    // La pliometría sigue bloqueada aunque la fuerza esté abierta.
    const jumps = await createExercise(coach.id, {
      name: 'Salto al cajón',
      category: 'pliometria',
      metricType: 'jump',
      muscles: ['Pierna'],
      equipment: ['Cajón'],
      movementType: undefined,
      description: undefined,
      technique: undefined,
      videoUrl: undefined,
      imageUrl: undefined,
    });
    const plyo = await createWorkout(coach.id, {
      name: 'Bloque C',
      description: undefined,
      goal: undefined,
      estimatedMinutes: 30,
      level: 'intermedio',
      category: undefined,
      isTemplate: false,
    });
    const plyoExerciseId = await addExerciseToWorkout(plyo.id, jumps.id);
    await replaceSets(plyo.id, plyoExerciseId, [{ ...SET, set_index: 1 }]);
    await expect(
      assignWorkout(coach.id, {
        workoutId: plyo.id,
        athleteIds: [athlete.id],
        scheduledDate: today,
        scheduledTime: undefined,
        notes: undefined,
      }),
    ).rejects.toThrow(/pliometría/i);
  });

  it('no deja que otro entrenador registre la pauta', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { saveGuidance } = await import('@/lib/services/clinical');
    const { todayKey } = await import('@/lib/domain/datetime');

    const intruso = await registerUser({
      email: 'intruso@clinical.local',
      password: 'contrasena-larga',
      firstName: 'Otro',
      lastName: 'Entrenador',
      role: 'coach',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [otroCoach] = await db().select('coaches', { user_id: intruso.user.id });
    const [users] = await db().select('users', { email: 'adrian@clinical.local' });
    const [athlete] = await db().select('athletes', { user_id: users.id });

    await expect(
      saveGuidance(
        otroCoach.id,
        athlete.id,
        {
          state: 'valorada',
          assessedOn: todayKey(),
          professional: 'Nadie',
          allowed: undefined,
          limits: undefined,
          notAllowed: undefined,
          reviewOn: undefined,
          allowsMaxEffort: true,
          allowsHeavyStrength: true,
          allowsPlyometrics: true,
          allowsTesting: true,
        },
        'Otro Entrenador',
      ),
    ).rejects.toThrow(/no está en tu equipo/i);
  });
});
