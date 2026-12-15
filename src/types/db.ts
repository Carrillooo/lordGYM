/**
 * Modelo de datos de LORDGYM.
 *
 * Cada interfaz representa una fila de una tabla. Los nombres de campo usan
 * snake_case para que el mismo tipo sirva tanto al driver local (JSON) como al
 * driver de Supabase/PostgreSQL sin capa de traducción.
 *
 * Reglas:
 *  - Las fechas con hora se guardan en UTC (ISO 8601, sufijo `Z`).
 *  - Las fechas "de calendario" (día de entrenamiento, check-in) se guardan como
 *    `YYYY-MM-DD` en la zona del usuario, porque representan un día natural.
 *  - Una plantilla de entrenamiento (`workouts`) NUNCA se sobrescribe con los
 *    resultados: éstos viven en `workout_sessions` / `session_sets`.
 */

export type Role = 'coach' | 'athlete';

/** Roles de staff. El MVP sólo activa `head_coach`, el resto queda preparado. */
export type StaffRole = 'head_coach' | 'strength_coach' | 'physio';

export type LinkStatus = 'pending' | 'active' | 'rejected' | 'archived';

export type AssignmentStatus = 'assigned' | 'started' | 'completed' | 'skipped';

export type SetStatus = 'pending' | 'completed' | 'skipped';

export type SetType =
  | 'normal'
  | 'warmup'
  | 'top_set'
  | 'back_off'
  | 'drop_set'
  | 'superset'
  | 'triset'
  | 'circuit'
  | 'amrap'
  | 'emom'
  | 'isometric'
  | 'eccentric';

/** Determina qué campos pide la UI al registrar una serie. */
export type MetricType = 'strength' | 'bodyweight' | 'time' | 'distance' | 'jump' | 'cardio';

export type ExerciseCategory =
  | 'pecho'
  | 'espalda'
  | 'hombro'
  | 'biceps'
  | 'triceps'
  | 'pierna'
  | 'core'
  | 'calistenia'
  | 'gimnasio'
  | 'movilidad'
  | 'pliometria'
  | 'velocidad'
  | 'agilidad'
  | 'prevencion'
  | 'cardio'
  | 'rehabilitacion';

export type RecordType = 'weight' | 'reps' | 'e1rm' | 'volume' | 'time' | 'distance';

export type AthleteStatus = 'active' | 'fatigue' | 'attention' | 'inactive';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
}

export interface CoachRow {
  id: string;
  user_id: string;
  coach_code: string;
  org_name: string | null;
  staff_role: StaffRole;
  created_at: string;
}

export interface AthleteRow {
  id: string;
  user_id: string;
  sport: string | null;
  position: string | null;
  team_name: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  laterality: 'diestro' | 'zurdo' | 'ambidiestro' | null;
  goals: string | null;
  injuries: string | null;
  notes: string | null;
  created_at: string;
}

export interface CoachAthleteRow {
  id: string;
  coach_id: string;
  athlete_id: string;
  status: LinkStatus;
  requested_at: string;
  responded_at: string | null;
}

export interface TeamRow {
  id: string;
  coach_id: string;
  name: string;
  sport: string | null;
  category: string | null;
  created_at: string;
}

export interface TeamMemberRow {
  id: string;
  team_id: string;
  athlete_id: string;
  created_at: string;
}

export interface ExerciseRow {
  id: string;
  /** `null` = ejercicio de la biblioteca global de LORDGYM. */
  owner_coach_id: string | null;
  name: string;
  category: ExerciseCategory;
  metric_type: MetricType;
  movement_type: string | null;
  muscles: string[];
  equipment: string[];
  description: string | null;
  technique: string | null;
  video_url: string | null;
  image_url: string | null;
  /** Clave de la ilustración (ver `components/exercise/poses.ts`). */
  figure_key: string | null;
  created_at: string;
}

/**
 * Vídeo de técnica que un entrenador cuelga de un ejercicio.
 *
 * Va en su propia tabla y no en `exercises.video_url` porque la biblioteca
 * global es compartida: el vídeo que graba Josep explicando el press de banca
 * es suyo, no del catálogo, y no debe verlo el club de al lado. Además así la
 * puesta al día del catálogo (`seed/reconcile.ts`) nunca lo pisa.
 */
export interface ExerciseMediaRow {
  id: string;
  coach_id: string;
  exercise_id: string;
  video_url: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Pauta de actividad registrada tras una consulta real.
 *
 * Mientras no exista fila, el estado es `pendiente` y no se permite nada
 * exigente. Lo rellena el entrenador (adulto responsable) con la fecha y el
 * profesional que la emitió: una casilla marcada por el jugador no sustituye
 * la valoración. No es un diagnóstico ni una autorización para competir.
 */
export interface ClinicalGuidanceRow {
  id: string;
  athlete_id: string;
  state: 'pendiente' | 'valorada';
  /** Día de la consulta (`YYYY-MM-DD`). `null` mientras esté pendiente. */
  assessed_on: string | null;
  /** Quién la emitió: medicina deportiva, pediatría, fisioterapia... */
  professional: string | null;
  /** Actividad habitual permitida, en palabras del profesional. */
  allowed: string | null;
  /** Ejercicios permitidos y sus límites. */
  limits: string | null;
  /** Actividades temporalmente no permitidas. */
  not_allowed: string | null;
  /** Criterios y fecha de revisión. */
  review_on: string | null;
  allows_max_effort: boolean;
  allows_heavy_strength: boolean;
  allows_plyometrics: boolean;
  allows_testing: boolean;
  /** Quién introdujo la pauta en la aplicación. */
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Zona exacta, con lado. El manual pide pie izquierdo, derecho y muslo por separado. */
export type SymptomRegion =
  | 'pie_izquierdo'
  | 'pie_derecho'
  | 'muslo_derecho'
  | 'muslo_izquierdo'
  | 'gemelo_derecho'
  | 'gemelo_izquierdo'
  | 'otra';

export type SymptomKind = 'calambre' | 'dolor' | 'presion' | 'quemazon' | 'hormigueo' | 'otro';

/**
 * Un síntoma concreto, tal y como apareció.
 *
 * Se registra sólo cuando surge por su cuenta: nunca se provoca el dolor para
 * medirlo. Es material para llevar a la consulta, no un diagnóstico, y no se
 * suma con nada para producir una «nota» de aptitud.
 *
 * `intensity` va de 0 a 10. Los campos que no se sepan quedan en `null`, que no
 * es lo mismo que cero.
 */
export interface SymptomEventRow {
  id: string;
  athlete_id: string;
  /** Día natural (`YYYY-MM-DD`). */
  date: string;
  /** Hora aproximada `HH:MM`, si se recuerda. */
  time: string | null;
  /** Qué estaba haciendo: entrenamiento, partido, reposo, andando... */
  activity: string | null;
  region: SymptomRegion;
  kind: SymptomKind;
  /** 0 = ninguno, 10 = el peor imaginable. `null` si no se valoró. */
  intensity: number | null;
  /** Cuánto duró, en minutos. `null` si no se sabe. */
  duration_minutes: number | null;
  /** Qué ocurrió al parar o cambiar de postura. */
  on_stopping: string | null;
  /** Hormigueo, debilidad o hinchazón acompañantes. `null` = no se preguntó. */
  tingling: boolean | null;
  weakness: boolean | null;
  swelling: boolean | null;
  /** Calzado, cordones, superficie. */
  footwear: string | null;
  note: string | null;
  created_at: string;
}

/**
 * Ficha de partido.
 *
 * Casi todo es `number | null` a propósito: si no hay vídeo ni minutos fiables,
 * el dato se marca como desconocido en vez de apuntar un cero. Las tasas
 * (acierto de tiro, robos por minuto) sólo se calculan cuando se conoce el
 * denominador: ver `lib/domain/match.ts`.
 *
 * Un cambio de categoría no es una caída de rendimiento, por eso `category` se
 * guarda en cada partido y no sólo en el perfil.
 */
export interface MatchLogRow {
  id: string;
  athlete_id: string;
  date: string;
  opponent: string;
  /** Categoría en la que se jugó ese partido. */
  category: string | null;
  competition: string | null;
  home: boolean | null;
  /** Minutos aproximados. `null` si no son fiables. */
  minutes: number | null;
  goals: number | null;
  shots_on_goal: number | null;
  shot_attempts: number | null;
  clean_steals: number | null;
  failed_steals: number | null;
  fouls: number | null;
  cards: number | null;
  /** Esfuerzo percibido 0–10. */
  rpe: number | null;
  pain_before: number | null;
  pain_during: number | null;
  pain_after: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type MatchPhase = 'defensiva' | 'ofensiva';

/**
 * Revisión de una acción concreta del partido.
 *
 * Son preguntas para responderse uno mismo viendo el vídeo propio. La
 * aplicación nunca pide subir vídeo de otros menores: aquí sólo se escribe.
 */
export interface MatchReviewRow {
  id: string;
  match_id: string;
  athlete_id: string;
  phase: MatchPhase;
  /** Situación del manual: «1 contra 1», «Amago rival»… */
  situation: string;
  answer: string;
  created_at: string;
}

/**
 * Un día de menú escolar, importado o introducido a mano.
 *
 * `source` + `external_id` hacen la importación idempotente: volver a cargar
 * el mismo fichero actualiza las filas en vez de duplicarlas. `origin`
 * distingue lo que publica el centro de una propuesta de casa, porque no
 * tienen la misma autoridad.
 *
 * Fuera de las fechas importadas no hay menú. No se extrapola.
 */
export interface SchoolMenuRow {
  id: string;
  athlete_id: string;
  date: string;
  origin: 'comedor' | 'propuesta';
  lunch: string;
  afternoon: string | null;
  note: string | null;
  /** De dónde salió: `S9`, `csv`, `manual`… */
  source: string;
  /** Clave estable dentro de esa fuente. Normalmente la fecha. */
  external_id: string;
  created_at: string;
  updated_at: string;
}

export type CalendarEventKind = 'partido' | 'entrenamiento' | 'colegio' | 'otro';

/**
 * Estado de un evento.
 *
 * `propuesto` es lo que llega de una importación sin confirmar; `confirmado`
 * lo que ya se sabe seguro; `completado` lo que pasó; `omitido` lo que no se
 * hizo, y `bloqueado` lo que la pauta clínica no permite todavía.
 */
export type CalendarEventState = 'propuesto' | 'confirmado' | 'completado' | 'omitido' | 'bloqueado';

/**
 * Un evento del calendario del jugador.
 *
 * `source` + `external_id` hacen la importación idempotente. Reimportar nunca
 * pisa un evento ya `completado`: lo que pasó, pasó.
 *
 * Una cancelación no borra la fila: `cancelled` queda en `true` para que se
 * vea que ese día hubo algo y se anuló, en lugar de dejar un hueco mudo.
 */
export interface CalendarEventRow {
  id: string;
  athlete_id: string;
  source: string;
  external_id: string;
  kind: CalendarEventKind;
  state: CalendarEventState;
  title: string;
  location: string | null;
  /** Instante UTC. */
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  /** Día natural en Europe/Madrid, para buscar por día sin recalcular zonas. */
  date: string;
  cancelled: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutRow {
  id: string;
  coach_id: string;
  name: string;
  description: string | null;
  goal: string | null;
  estimated_minutes: number | null;
  level: 'iniciacion' | 'intermedio' | 'avanzado' | null;
  category: string | null;
  is_template: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkoutExerciseRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  /** Ejercicios con el mismo grupo se ejecutan encadenados (superserie). */
  superset_group: string | null;
  rest_seconds: number;
  tempo: string | null;
  notes: string | null;
}

export interface WorkoutSetRow {
  id: string;
  workout_exercise_id: string;
  set_index: number;
  set_type: SetType;
  target_reps: number | null;
  target_weight_kg: number | null;
  target_percent_1rm: number | null;
  target_rpe: number | null;
  target_rir: number | null;
  target_duration_seconds: number | null;
  target_distance_m: number | null;
  target_velocity_ms: number | null;
  rest_seconds: number | null;
  notes: string | null;
}

export interface ProgramRow {
  id: string;
  coach_id: string;
  name: string;
  description: string | null;
  weeks_count: number;
  start_date: string | null;
  created_at: string;
}

export interface ProgramWeekRow {
  id: string;
  program_id: string;
  week_index: number;
  title: string | null;
  notes: string | null;
}

export interface ProgramWorkoutRow {
  id: string;
  program_week_id: string;
  workout_id: string;
  /** 1 = lunes … 7 = domingo (ISO-8601). */
  day_of_week: number;
}

export interface AssignmentRow {
  id: string;
  coach_id: string;
  athlete_id: string;
  workout_id: string;
  program_id: string | null;
  /** `YYYY-MM-DD` en zona del usuario. */
  scheduled_date: string;
  /** `HH:mm` opcional. */
  scheduled_time: string | null;
  status: AssignmentStatus;
  notes: string | null;
  created_at: string;
}

export interface WorkoutSessionRow {
  id: string;
  assignment_id: string | null;
  athlete_id: string;
  workout_id: string;
  status: AssignmentStatus;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  session_rpe: number | null;
  feeling: number | null;
  fatigue: number | null;
  soreness: number | null;
  comment: string | null;
  total_volume_kg: number;
  training_load_au: number | null;
}

export interface SessionExerciseRow {
  id: string;
  session_id: string;
  workout_exercise_id: string | null;
  exercise_id: string;
  position: number;
  superset_group: string | null;
  rest_seconds: number;
  notes: string | null;
  athlete_comment: string | null;
  video_url: string | null;
}

export interface SessionSetRow {
  id: string;
  session_exercise_id: string;
  set_index: number;
  set_type: SetType;
  target_reps: number | null;
  target_weight_kg: number | null;
  actual_reps: number | null;
  actual_weight_kg: number | null;
  actual_duration_seconds: number | null;
  actual_distance_m: number | null;
  rpe: number | null;
  status: SetStatus;
  completed_at: string | null;
}

export interface PersonalRecordRow {
  id: string;
  athlete_id: string;
  exercise_id: string;
  record_type: RecordType;
  value: number;
  reps: number | null;
  weight_kg: number | null;
  achieved_at: string;
  session_id: string | null;
}

/**
 * Escala en la que se tomó un check-in. Los registros antiguos se tomaron de 1 a
 * 5 y los nuevos de 0 a 10 (documento 05 del manual): un 3 no significa lo mismo
 * en cada una, así que la escala viaja con la fila y nunca se mezclan al
 * promediar ni al dibujar una tendencia.
 */
export type WellnessScale = '1-5' | '0-10';

/**
 * Check-in diario.
 *
 * Todas las medidas son opcionales a propósito: lo que no se midió se guarda
 * como `null`, no como cero. Un cero es "no me dolía nada", que es un dato; un
 * nulo es "no lo apunté", que no lo es.
 */
export interface WellnessLogRow {
  id: string;
  athlete_id: string;
  date: string;
  scale: WellnessScale;
  /** Horas reales dormidas, con un decimal. */
  sleep_hours: number | null;
  /** Calidad del sueño. */
  sleep: number | null;
  energy: number | null;
  fatigue: number | null;
  /** Dolor por zona, cada pie y el muslo por separado: no se suman. */
  pain_foot_left: number | null;
  pain_foot_right: number | null;
  pain_thigh_right: number | null;
  /** Si hubo calambre ese día. El detalle vive en `symptom_events`. */
  cramp: boolean | null;
  /** Columnas de la escala 1–5, que ya no se piden pero no se borran. */
  stress: number | null;
  soreness: number | null;
  motivation: number | null;
  note: string | null;
  created_at: string;
}

export interface PainLogRow {
  id: string;
  athlete_id: string;
  date: string;
  body_part: string;
  side: 'izquierda' | 'derecha' | 'central';
  intensity: number;
  note: string | null;
  created_at: string;
}

export interface BodyweightLogRow {
  id: string;
  athlete_id: string;
  date: string;
  weight_kg: number;
}

export interface TestRow {
  id: string;
  coach_id: string | null;
  name: string;
  unit: string;
  category: string;
  /** `true` para pruebas donde menos es mejor (sprints, agilidad). */
  lower_is_better: boolean;
}

export interface TestResultRow {
  id: string;
  test_id: string;
  athlete_id: string;
  date: string;
  value: number;
  note: string | null;
  created_at: string;
}

export interface MessageRow {
  id: string;
  /** `coachId:athleteId`, estable en ambos sentidos. */
  thread_key: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  attachment_url: string | null;
  attachment_type: 'image' | 'video' | null;
  created_at: string;
  read_at: string | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: 'assignment' | 'reminder' | 'record' | 'comment' | 'link_request' | 'alert';
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
  read_at: string | null;
}

export interface CoachNoteRow {
  id: string;
  coach_id: string;
  athlete_id: string;
  body: string;
  visible_to_athlete: boolean;
  created_at: string;
}

export interface GoalRow {
  id: string;
  athlete_id: string;
  coach_id: string;
  title: string;
  metric: 'exercise_e1rm' | 'exercise_weight' | 'test' | 'bodyweight' | 'custom';
  exercise_id: string | null;
  test_id: string | null;
  start_value: number | null;
  target_value: number;
  unit: string;
  lower_is_better: boolean;
  due_date: string | null;
  created_at: string;
}

/**
 * Estado interno de la aplicación. Hoy sólo guarda la marca de sembrado, que
 * sirve además de cerrojo atómico: en serverless pueden arrancar varias
 * instancias a la vez y sólo una debe sembrar (la clave primaria lo garantiza).
 */
export interface AppStateRow {
  key: string;
  value: string;
  created_at: string;
}

export interface SessionTokenRow {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

/** Mapa tabla → tipo de fila. Es la fuente de verdad del driver de datos. */
export interface Tables {
  users: UserRow;
  profiles: ProfileRow;
  coaches: CoachRow;
  athletes: AthleteRow;
  coach_athletes: CoachAthleteRow;
  teams: TeamRow;
  team_members: TeamMemberRow;
  exercises: ExerciseRow;
  exercise_media: ExerciseMediaRow;
  clinical_guidance: ClinicalGuidanceRow;
  symptom_events: SymptomEventRow;
  match_logs: MatchLogRow;
  match_reviews: MatchReviewRow;
  school_menus: SchoolMenuRow;
  calendar_events: CalendarEventRow;
  workouts: WorkoutRow;
  workout_exercises: WorkoutExerciseRow;
  workout_sets: WorkoutSetRow;
  programs: ProgramRow;
  program_weeks: ProgramWeekRow;
  program_workouts: ProgramWorkoutRow;
  assignments: AssignmentRow;
  workout_sessions: WorkoutSessionRow;
  session_exercises: SessionExerciseRow;
  session_sets: SessionSetRow;
  personal_records: PersonalRecordRow;
  wellness_logs: WellnessLogRow;
  pain_logs: PainLogRow;
  bodyweight_logs: BodyweightLogRow;
  tests: TestRow;
  test_results: TestResultRow;
  messages: MessageRow;
  notifications: NotificationRow;
  coach_notes: CoachNoteRow;
  goals: GoalRow;
  auth_sessions: SessionTokenRow;
  app_state: AppStateRow;
}

export type TableName = keyof Tables;

export const TABLE_NAMES: TableName[] = [
  'users',
  'profiles',
  'coaches',
  'athletes',
  'coach_athletes',
  'teams',
  'team_members',
  'exercises',
  'exercise_media',
  'clinical_guidance',
  'symptom_events',
  'match_logs',
  'match_reviews',
  'school_menus',
  'calendar_events',
  'workouts',
  'workout_exercises',
  'workout_sets',
  'programs',
  'program_weeks',
  'program_workouts',
  'assignments',
  'workout_sessions',
  'session_exercises',
  'session_sets',
  'personal_records',
  'wellness_logs',
  'pain_logs',
  'bodyweight_logs',
  'tests',
  'test_results',
  'messages',
  'notifications',
  'coach_notes',
  'goals',
  'auth_sessions',
  'app_state',
];
