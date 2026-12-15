'use server';

import { revalidatePath } from 'next/cache';
import { requireCoachAction } from '@/lib/auth/guards';
import { saveGuidance } from '@/lib/services/clinical';
import { clinicalGuidanceSchema } from '@/lib/validation/schemas';
import { errorState, fromException, successState, zodFieldErrors, type ActionState } from './state';

function optional(formData: FormData, key: string): string | undefined {
  const value = String(formData.get(key) ?? '').trim();
  return value === '' ? undefined : value;
}

/**
 * Registra la pauta de actividad de un jugador.
 *
 * La guarda el entrenador, no el jugador: el manual es explícito en que una
 * casilla marcada por el propio deportista no sustituye la valoración.
 */
export async function saveGuidanceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const { coach, profile } = await requireCoachAction();
    const athleteId = String(formData.get('athleteId') ?? '');
    if (!athleteId) return errorState('Falta el jugador.');

    const parsed = clinicalGuidanceSchema.safeParse({
      state: String(formData.get('state') ?? 'pendiente'),
      assessedOn: optional(formData, 'assessedOn'),
      professional: optional(formData, 'professional'),
      allowed: optional(formData, 'allowed'),
      limits: optional(formData, 'limits'),
      notAllowed: optional(formData, 'notAllowed'),
      reviewOn: optional(formData, 'reviewOn'),
      allowsMaxEffort: formData.get('allowsMaxEffort') === 'on',
      allowsHeavyStrength: formData.get('allowsHeavyStrength') === 'on',
      allowsPlyometrics: formData.get('allowsPlyometrics') === 'on',
      allowsTesting: formData.get('allowsTesting') === 'on',
    });
    if (!parsed.success) return errorState('Revisa la pauta.', zodFieldErrors(parsed.error));

    const quien = `${profile.first_name} ${profile.last_name}`.trim();
    await saveGuidance(coach.id, athleteId, parsed.data, quien);
    revalidatePath(`/coach/players/${athleteId}`);
    revalidatePath('/player');
    return successState(
      parsed.data.state === 'valorada' ? 'Pauta registrada.' : 'Guardado. Sigue constando como pendiente.',
    );
  } catch (error) {
    return fromException(error);
  }
}
