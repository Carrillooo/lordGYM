'use server';

import { revalidatePath } from 'next/cache';
import { requireAthleteAction } from '@/lib/auth/guards';
import { deleteMatch, saveMatch, saveReview } from '@/lib/services/matches';
import { matchReviewSchema, matchSchema } from '@/lib/validation/schemas';
import { errorState, fromException, successState, zodFieldErrors, type ActionState } from './state';

/** Un campo vacío es «no lo sé», no un cero. */
function dato(formData: FormData, key: string): string | undefined {
  const value = String(formData.get(key) ?? '').trim();
  return value === '' ? undefined : value;
}

export async function saveMatchAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const local = dato(formData, 'home');
    const parsed = matchSchema.safeParse({
      matchId: dato(formData, 'matchId'),
      date: formData.get('date'),
      opponent: formData.get('opponent'),
      category: dato(formData, 'category'),
      competition: dato(formData, 'competition'),
      home: local === undefined ? undefined : local === 'si',
      minutes: dato(formData, 'minutes'),
      goals: dato(formData, 'goals'),
      shotsOnGoal: dato(formData, 'shotsOnGoal'),
      shotAttempts: dato(formData, 'shotAttempts'),
      cleanSteals: dato(formData, 'cleanSteals'),
      failedSteals: dato(formData, 'failedSteals'),
      fouls: dato(formData, 'fouls'),
      cards: dato(formData, 'cards'),
      rpe: dato(formData, 'rpe'),
      painBefore: dato(formData, 'painBefore'),
      painDuring: dato(formData, 'painDuring'),
      painAfter: dato(formData, 'painAfter'),
      note: dato(formData, 'note'),
    });
    if (!parsed.success) return errorState('Revisa la ficha del partido.', zodFieldErrors(parsed.error));
    const match = await saveMatch(athlete.id, parsed.data);
    revalidatePath('/player/partidos');
    revalidatePath(`/player/partidos/${match.id}`);
    return successState('Partido guardado.');
  } catch (error) {
    return fromException(error);
  }
}

export async function saveReviewAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { athlete } = await requireAthleteAction();
    const parsed = matchReviewSchema.safeParse({
      matchId: formData.get('matchId'),
      phase: formData.get('phase'),
      situation: formData.get('situation'),
      answer: formData.get('answer'),
    });
    if (!parsed.success) return errorState('Escribe tu respuesta.', zodFieldErrors(parsed.error));
    await saveReview(athlete.id, parsed.data);
    revalidatePath(`/player/partidos/${parsed.data.matchId}`);
    return successState('Guardado.');
  } catch (error) {
    return fromException(error);
  }
}

export async function deleteMatchAction(formData: FormData): Promise<void> {
  const { athlete } = await requireAthleteAction();
  await deleteMatch(athlete.id, String(formData.get('matchId') ?? ''));
  revalidatePath('/player/partidos');
}
