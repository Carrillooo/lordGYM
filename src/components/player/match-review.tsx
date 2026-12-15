'use client';

import { useActionState } from 'react';
import { saveReviewAction } from '@/lib/actions/matches';
import { idleState } from '@/lib/actions/state';
import { Alert } from '@/components/ui/primitives';
import { Textarea, SubmitButton } from '@/components/ui/form';
import type { ReviewPrompt } from '@/lib/domain/match';

/**
 * Una pregunta de revisión.
 *
 * Es para responderse uno mismo viendo su propio vídeo. La aplicación no pide
 * subir vídeo de otros menores, y aquí no se emite ningún dictamen arbitral:
 * la regla aplicable se revisa con el entrenador.
 */
export function MatchReview({
  matchId,
  prompt,
  answer,
}: {
  matchId: string;
  prompt: ReviewPrompt;
  answer: string | null;
}) {
  const [state, action] = useActionState(saveReviewAction, idleState);
  const id = `review-${prompt.situation.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <form action={action} className="space-y-2 py-3">
      <input type="hidden" name="matchId" value={matchId} />
      <input type="hidden" name="phase" value={prompt.phase} />
      <input type="hidden" name="situation" value={prompt.situation} />
      <div>
        <p className="text-sm font-medium text-ink-100">{prompt.situation}</p>
        <label htmlFor={id} className="mt-0.5 block text-sm text-ink-400">
          {prompt.question}
        </label>
      </div>
      <Textarea id={id} name="answer" rows={2} defaultValue={answer ?? ''} placeholder="Lo que viste en el vídeo" />
      {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
      <SubmitButton size="sm" variant="secondary">
        {answer ? 'Actualizar' : 'Guardar'}
      </SubmitButton>
    </form>
  );
}
