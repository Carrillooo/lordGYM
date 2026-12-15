'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAthleteAction } from '@/lib/auth/guards';
import {
  abandonSession,
  finishSession,
  logSet,
  exerciseVideoUrl,
  setExerciseComment,
  setExerciseVideoUrl,
  startSession,
  type FinishSummary,
} from '@/lib/services/sessions';
import { deleteSymptom, saveBodyweight, savePain, saveSymptom, saveWellness } from '@/lib/services/wellness';
import { removeIfOwned } from '@/lib/media';
import {
  bodyweightSchema,
  finishSessionSchema,
  logSetSchema,
  painSchema,
  symptomSchema,
  wellnessSchema,
} from '@/lib/validation/schemas';
import { errorState, fromException, successState, zodFieldErrors, type ActionState } from './state';

/** Arranca la sesión de una asignación y lleva al modo entrenamiento. */
export async function startSessionAction(formData: FormData): Promise<void> {
  const { athlete } = await requireAthleteAction();
  const session = await startSession(athlete.id, String(formData.get('assignmentId') ?? ''));
  revalidatePath('/player');
  redirect(`/player/workout/${session.id}`);
}

export interface LogSetResult extends ActionState {
  setId?: string;
}

/**
 * Registra una serie. Se llama desde el modo entrenamiento y también desde la
 * cola offline al recuperar conexión, por eso es idempotente.
 */
export async function logSetAction(input: {
  sessionId: string;
  setId: string;
  actualReps?: number | null;
  actualWeightKg?: number | null;
  actualDurationSeconds?: number | null;
  actualDistanceM?: number | null;
  rpe?: number | null;
  status: 'pending' | 'completed' | 'skipped';
}): Promise<LogSetResult> {
  try {
    const { athlete } = await requireAthleteAction();
    const parsed = logSetSchema.safeParse(input);
    if (!parsed.success) return errorState('Datos de serie no válidos.', zodFieldErrors(parsed.error));
    const row = await logSet(athlete.id, parsed.data);
    return { ...successState(), setId: row.id };
  } catch (error) {
    return fromException(error, 'No se ha podido guardar la serie.');
  }
}

export async function saveExerciseCommentAction(input: {
  sessionExerciseId: string;
  comment: string | null;
  videoUrl?: string | null;
}): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    await setExerciseComment(athlete.id, input.sessionExerciseId, input.comment, input.videoUrl);
    return successState('Comentario guardado.');
  } catch (error) {
    return fromException(error);
  }
}

/**
 * Guarda (o quita) el vídeo que el jugador graba de su serie para que el
 * entrenador le corrija la técnica. Va aparte del comentario porque la subida
 * termina cuando termina, no cuando el jugador pulsa «guardar».
 */
export async function saveSessionVideoAction(input: {
  sessionExerciseId: string;
  videoUrl: string | null;
}): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    if (input.videoUrl && input.videoUrl.length > 1000) return errorState('Enlace demasiado largo.');
    const previous = await exerciseVideoUrl(athlete.id, input.sessionExerciseId);
    await setExerciseVideoUrl(athlete.id, input.sessionExerciseId, input.videoUrl);
    if (previous && previous !== input.videoUrl) await removeIfOwned(previous);
    return successState(input.videoUrl ? 'Vídeo enviado a tu entrenador.' : 'Vídeo quitado.');
  } catch (error) {
    return fromException(error, 'No se ha podido guardar el vídeo.');
  }
}

export interface FinishResult extends ActionState {
  summary?: FinishSummary;
}

export async function finishSessionAction(input: {
  sessionId: string;
  durationSeconds: number;
  sessionRpe: number;
  feeling: number;
  fatigue: number;
  soreness: number;
  comment?: string;
}): Promise<FinishResult> {
  try {
    const { athlete } = await requireAthleteAction();
    const parsed = finishSessionSchema.safeParse(input);
    if (!parsed.success) return errorState('Faltan datos del resumen.', zodFieldErrors(parsed.error));
    const summary = await finishSession(athlete.id, parsed.data);
    revalidatePath('/player');
    revalidatePath('/player/progress');
    revalidatePath('/player/calendar');
    return { ...successState('Entrenamiento completado.'), summary };
  } catch (error) {
    return fromException(error, 'No se ha podido cerrar la sesión.');
  }
}

export async function abandonSessionAction(formData: FormData): Promise<void> {
  const { athlete } = await requireAthleteAction();
  await abandonSession(athlete.id, String(formData.get('sessionId') ?? ''));
  revalidatePath('/player');
  redirect('/player');
}

export async function saveWellnessAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    // Vacío es vacío: no se convierte a 0, que sería afirmar que se midió.
    const medida = (campo: string): string | undefined => {
      const valor = formData.get(campo);
      if (typeof valor !== 'string' || valor.trim() === '') return undefined;
      return valor;
    };
    const parsed = wellnessSchema.safeParse({
      date: formData.get('date'),
      sleepHours: medida('sleepHours'),
      sleep: medida('sleep'),
      energy: medida('energy'),
      fatigue: medida('fatigue'),
      painFootLeft: medida('painFootLeft'),
      painFootRight: medida('painFootRight'),
      painThighRight: medida('painThighRight'),
      cramp: formData.get('cramp') === 'si' ? true : formData.get('cramp') === 'no' ? false : undefined,
      note: formData.get('note'),
    });
    if (!parsed.success) {
      // El motivo concreto va en el aviso, no un «revisa el formulario» que no
      // dice qué revisar: el formulario no pinta errores campo a campo.
      const errores = zodFieldErrors(parsed.error);
      const primero = parsed.error.issues[0]?.message;
      return errorState(primero ?? 'Revisa el check-in.', errores);
    }
    await saveWellness(athlete.id, parsed.data);
    revalidatePath('/player/wellness');
    revalidatePath('/player');
    return successState('Check-in guardado.');
  } catch (error) {
    return fromException(error);
  }
}

export async function savePainAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const parsed = painSchema.safeParse({
      date: formData.get('date'),
      bodyPart: formData.get('bodyPart'),
      side: formData.get('side'),
      intensity: Number(formData.get('intensity')),
      note: formData.get('note'),
    });
    if (!parsed.success) return errorState('Selecciona la zona y la intensidad.', zodFieldErrors(parsed.error));
    await savePain(athlete.id, parsed.data);
    revalidatePath('/player/wellness');
    return successState('Molestia registrada. Tu entrenador la verá en tu ficha.');
  } catch (error) {
    return fromException(error);
  }
}

/**
 * Registra un síntoma. Sólo cuando aparece por su cuenta: la pantalla no pide
 * reproducir el dolor para medirlo.
 *
 * Las casillas sin marcar se envían como `undefined`, no como `false`: que
 * nadie haya preguntado por el hormigueo no es lo mismo que no haberlo tenido.
 */
export async function saveSymptomAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const marcada = (key: string) => (formData.get(key) === 'on' ? true : undefined);
    const parsed = symptomSchema.safeParse({
      date: formData.get('date'),
      time: formData.get('time'),
      activity: formData.get('activity'),
      region: formData.get('region'),
      kind: formData.get('kind'),
      intensity: formData.get('intensity'),
      durationMinutes: formData.get('durationMinutes'),
      onStopping: formData.get('onStopping'),
      tingling: marcada('tingling'),
      weakness: marcada('weakness'),
      swelling: marcada('swelling'),
      footwear: formData.get('footwear'),
      note: formData.get('note'),
    });
    if (!parsed.success) return errorState('Revisa el registro.', zodFieldErrors(parsed.error));
    await saveSymptom(athlete.id, parsed.data);
    revalidatePath('/player/salud');
    revalidatePath('/player/wellness');
    return successState('Registrado. Llévalo a la consulta.');
  } catch (error) {
    return fromException(error);
  }
}

export async function deleteSymptomAction(formData: FormData): Promise<void> {
  const { athlete } = await requireAthleteAction();
  await deleteSymptom(athlete.id, String(formData.get('symptomId') ?? ''));
  revalidatePath('/player/salud');
}

export async function saveBodyweightAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const parsed = bodyweightSchema.safeParse({
      date: formData.get('date'),
      weightKg: Number(String(formData.get('weightKg') ?? '').replace(',', '.')),
    });
    if (!parsed.success) return errorState('Introduce un peso válido.', zodFieldErrors(parsed.error));
    await saveBodyweight(athlete.id, parsed.data);
    revalidatePath('/player/progress');
    revalidatePath('/player/profile');
    return successState('Peso registrado.');
  } catch (error) {
    return fromException(error);
  }
}
