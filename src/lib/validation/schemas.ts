import { z } from 'zod';
import { CATEGORY_ORDER, SET_TYPE_ORDER } from '@/lib/domain/labels';

/**
 * Normaliza "vacío" a `undefined` para que `.optional()` funcione tanto con
 * `FormData` (que da `null` cuando el campo no existe) como con los payloads
 * JSON de los componentes cliente, que envían `null` explícito.
 */
const emptyToUndefined = (value: unknown) =>
  value === null || (typeof value === 'string' && value.trim() === '') ? undefined : value;

export const optionalString = z.preprocess(emptyToUndefined, z.string().trim().max(2000).optional());
export const optionalNumber = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return undefined;
    if (typeof value === 'string') return Number(value.replace(',', '.'));
    return value;
  },
  z.number().finite().optional(),
);

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida (YYYY-MM-DD)');
export const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Hora no válida (HH:mm)');

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Introduce un email válido.'),
    password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(200),
    firstName: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
    lastName: z.string().trim().min(1, 'Los apellidos son obligatorios.').max(120),
    birthDate: z.preprocess(emptyToUndefined, dateKeySchema.optional()),
    role: z.enum(['coach', 'athlete']),
    avatarUrl: z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
    coachCode: z.preprocess(emptyToUndefined, z.string().trim().max(20).optional()),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Introduce un email válido.'),
    password: z.string().min(1, 'Introduce tu contraseña.'),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Introduce tu contraseña actual.'),
    next: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres.').max(200),
    repeat: z.string().min(1, 'Repite la nueva contraseña.'),
  })
  .strict()
  .refine((value) => value.next === value.repeat, {
    message: 'Las dos contraseñas nuevas no coinciden.',
    path: ['repeat'],
  })
  .refine((value) => value.next !== value.current, {
    message: 'La nueva contraseña debe ser distinta de la actual.',
    path: ['next'],
  });

export const athleteProfileSchema = z.object({
  sport: optionalString,
  position: optionalString,
  teamName: optionalString,
  heightCm: optionalNumber,
  weightKg: optionalNumber,
  laterality: z.preprocess(emptyToUndefined, z.enum(['diestro', 'zurdo', 'ambidiestro']).optional()),
  goals: optionalString,
  injuries: optionalString,
  notes: optionalString,
});

export const exerciseSchema = z.object({
  name: z.string().trim().min(2, 'El nombre es obligatorio.').max(120),
  category: z.enum(CATEGORY_ORDER as [(typeof CATEGORY_ORDER)[number], ...typeof CATEGORY_ORDER]),
  metricType: z.enum(['strength', 'bodyweight', 'time', 'distance', 'jump', 'cardio']),
  movementType: optionalString,
  muscles: z.preprocess(
    (value) => (typeof value === 'string' ? value.split(',').map((m) => m.trim()).filter(Boolean) : value),
    z.array(z.string().max(60)).max(20).default([]),
  ),
  equipment: z.preprocess(
    (value) => (typeof value === 'string' ? value.split(',').map((m) => m.trim()).filter(Boolean) : value),
    z.array(z.string().max(60)).max(20).default([]),
  ),
  description: optionalString,
  technique: optionalString,
  videoUrl: z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
  imageUrl: z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
});

export const workoutSchema = z.object({
  name: z.string().trim().min(2, 'Ponle un nombre a la sesión.').max(120),
  description: optionalString,
  goal: optionalString,
  estimatedMinutes: optionalNumber,
  level: z.preprocess(emptyToUndefined, z.enum(['iniciacion', 'intermedio', 'avanzado']).optional()),
  category: optionalString,
  isTemplate: z.coerce.boolean().default(false),
});

export const setConfigSchema = z.object({
  setIndex: z.number().int().min(1).max(50),
  setType: z.enum(SET_TYPE_ORDER as [(typeof SET_TYPE_ORDER)[number], ...typeof SET_TYPE_ORDER]),
  targetReps: optionalNumber,
  targetWeightKg: optionalNumber,
  targetPercent1rm: optionalNumber,
  targetRpe: optionalNumber,
  targetRir: optionalNumber,
  targetDurationSeconds: optionalNumber,
  targetDistanceM: optionalNumber,
  targetVelocityMs: optionalNumber,
  restSeconds: optionalNumber,
  notes: optionalString,
});

export const workoutExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  position: z.number().int().min(0),
  supersetGroup: z.preprocess(emptyToUndefined, z.string().max(20).optional()),
  restSeconds: z.number().int().min(0).max(3600).default(90),
  tempo: optionalString,
  notes: optionalString,
  sets: z.array(setConfigSchema).min(1, 'Añade al menos una serie.').max(50),
});

export const assignSchema = z.object({
  workoutId: z.string().min(1),
  athleteIds: z.array(z.string().min(1)).min(1, 'Selecciona al menos un jugador.'),
  scheduledDate: dateKeySchema,
  scheduledTime: z.preprocess(emptyToUndefined, timeSchema.optional()),
  notes: optionalString,
});

export const logSetSchema = z.object({
  sessionId: z.string().min(1),
  setId: z.string().min(1),
  actualReps: optionalNumber,
  actualWeightKg: optionalNumber,
  actualDurationSeconds: optionalNumber,
  actualDistanceM: optionalNumber,
  rpe: optionalNumber,
  status: z.enum(['pending', 'completed', 'skipped']),
});

export const finishSessionSchema = z.object({
  sessionId: z.string().min(1),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 12),
  sessionRpe: z.number().min(1).max(10),
  feeling: z.number().int().min(1).max(5),
  fatigue: z.number().int().min(1).max(10),
  soreness: z.number().int().min(1).max(10),
  comment: optionalString,
});

/** Una medida de 0 a 10 que se puede dejar en blanco: ausente es nulo, no cero. */
const escala010 = optionalNumber.pipe(z.number().int().min(0).max(10).optional());

/**
 * Check-in diario en la escala del manual (documento 05).
 *
 * Todo es opcional menos la fecha, pero algo hay que haber apuntado: un
 * formulario entero en blanco no es un check-in y se rechaza en lugar de
 * guardar una fila de nulos que luego parece un día registrado.
 *
 * El dolor va por zona y no se suma: el pie izquierdo, el derecho y el muslo
 * derecho son tres datos distintos, y juntarlos en un número borraría
 * justamente lo que la consulta necesita saber.
 */
export const wellnessSchema = z
  .object({
    date: dateKeySchema,
    sleepHours: z.preprocess(
      (value) => {
        if (value === '' || value === null || value === undefined) return undefined;
        if (typeof value === 'string') return Number(value.replace(',', '.'));
        return value;
      },
      z.number().min(0).max(24).optional(),
    ),
    sleep: escala010,
    energy: escala010,
    fatigue: escala010,
    painFootLeft: escala010,
    painFootRight: escala010,
    painThighRight: escala010,
    cramp: z.boolean().optional(),
    note: optionalString,
  })
  .refine(
    (value) =>
      value.sleepHours !== undefined ||
      value.sleep !== undefined ||
      value.energy !== undefined ||
      value.fatigue !== undefined ||
      value.painFootLeft !== undefined ||
      value.painFootRight !== undefined ||
      value.painThighRight !== undefined ||
      value.cramp !== undefined ||
      (value.note ?? '') !== '',
    { message: 'Apunta al menos un dato: un check-in vacío no se guarda.', path: ['sleep'] },
  );

/**
 * Pauta de actividad tras una consulta. Si el estado es `valorada` exige fecha
 * y profesional: sin eso no es una pauta, es una casilla marcada.
 */
export const clinicalGuidanceSchema = z
  .object({
    state: z.enum(['pendiente', 'valorada']),
    assessedOn: dateKeySchema.nullable().optional(),
    professional: optionalString,
    allowed: optionalString,
    limits: optionalString,
    notAllowed: optionalString,
    reviewOn: dateKeySchema.nullable().optional(),
    allowsMaxEffort: z.boolean().default(false),
    allowsHeavyStrength: z.boolean().default(false),
    allowsPlyometrics: z.boolean().default(false),
    allowsTesting: z.boolean().default(false),
  })
  .refine((value) => value.state === 'pendiente' || Boolean(value.assessedOn), {
    message: 'Indica la fecha de la consulta.',
    path: ['assessedOn'],
  })
  .refine((value) => value.state === 'pendiente' || Boolean(value.professional), {
    message: 'Indica qué profesional emitió la pauta.',
    path: ['professional'],
  });

/**
 * Un síntoma tal y como apareció. Casi todo es opcional a propósito: si no se
 * sabe la duración, se guarda nula, no como cero.
 */
export const symptomSchema = z.object({
  date: dateKeySchema,
  time: z.preprocess(emptyToUndefined, z.string().regex(/^\d{2}:\d{2}$/).optional()),
  activity: optionalString,
  region: z.enum([
    'pie_izquierdo',
    'pie_derecho',
    'muslo_derecho',
    'muslo_izquierdo',
    'gemelo_derecho',
    'gemelo_izquierdo',
    'otra',
  ]),
  kind: z.enum(['calambre', 'dolor', 'presion', 'quemazon', 'hormigueo', 'otro']),
  intensity: optionalNumber.pipe(z.number().int().min(0).max(10).optional()),
  durationMinutes: optionalNumber.pipe(z.number().int().min(0).max(600).optional()),
  onStopping: optionalString,
  tingling: z.boolean().optional(),
  weakness: z.boolean().optional(),
  swelling: z.boolean().optional(),
  footwear: optionalString,
  note: optionalString,
});

/** Contador opcional: vacío = desconocido, nunca cero. */
const contador = optionalNumber.pipe(z.number().int().min(0).max(999).optional());

export const matchSchema = z.object({
  matchId: optionalString,
  date: dateKeySchema,
  opponent: z.string().trim().min(1).max(80),
  category: optionalString,
  competition: optionalString,
  home: z.boolean().optional(),
  minutes: optionalNumber.pipe(z.number().int().min(0).max(300).optional()),
  goals: contador,
  shotsOnGoal: contador,
  shotAttempts: contador,
  cleanSteals: contador,
  failedSteals: contador,
  fouls: contador,
  cards: contador,
  rpe: escala010,
  painBefore: escala010,
  painDuring: escala010,
  painAfter: escala010,
  note: optionalString,
});

export const matchReviewSchema = z.object({
  matchId: z.string().trim().min(1),
  phase: z.enum(['defensiva', 'ofensiva']),
  situation: z.string().trim().min(1).max(60),
  answer: z.string().trim().min(1).max(2000),
});

export const painSchema = z.object({
  date: dateKeySchema,
  bodyPart: z.string().trim().min(1).max(60),
  side: z.enum(['izquierda', 'derecha', 'central']),
  intensity: z.number().int().min(1).max(10),
  note: optionalString,
});

export const bodyweightSchema = z.object({
  date: dateKeySchema,
  weightKg: z.number().min(20).max(300),
});

export const testResultSchema = z.object({
  testId: z.string().min(1),
  athleteId: z.string().min(1),
  date: dateKeySchema,
  value: z.number().finite(),
  note: optionalString,
});

export const messageSchema = z.object({
  recipientId: z.string().min(1),
  body: z.string().trim().min(1, 'Escribe un mensaje.').max(2000),
  attachmentUrl: z.preprocess(emptyToUndefined, z.string().url().max(500).optional()),
  attachmentType: z.preprocess(emptyToUndefined, z.enum(['image', 'video']).optional()),
});

export const goalSchema = z.object({
  athleteId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  metric: z.enum(['exercise_e1rm', 'exercise_weight', 'test', 'bodyweight', 'custom']),
  exerciseId: z.preprocess(emptyToUndefined, z.string().optional()),
  testId: z.preprocess(emptyToUndefined, z.string().optional()),
  startValue: optionalNumber,
  targetValue: z.number().finite(),
  unit: z.string().trim().max(20).default('kg'),
  lowerIsBetter: z.coerce.boolean().default(false),
  dueDate: z.preprocess(emptyToUndefined, dateKeySchema.optional()),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type WorkoutInput = z.infer<typeof workoutSchema>;
export type WorkoutExerciseInput = z.infer<typeof workoutExerciseSchema>;
export type SetConfigInput = z.infer<typeof setConfigSchema>;
export type AssignInput = z.infer<typeof assignSchema>;
export type LogSetInput = z.infer<typeof logSetSchema>;
export type FinishSessionInput = z.infer<typeof finishSessionSchema>;
