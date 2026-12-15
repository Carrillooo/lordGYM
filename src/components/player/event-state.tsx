'use client';

import { useActionState } from 'react';
import { setEventStateAction } from '@/lib/actions/calendar-import';
import { idleState } from '@/lib/actions/state';
import type { CalendarEventState } from '@/types/db';

const SIGUIENTE: Record<CalendarEventState, { state: CalendarEventState; label: string }[]> = {
  propuesto: [
    { state: 'confirmado', label: 'Confirmar' },
    { state: 'omitido', label: 'No va' },
  ],
  confirmado: [
    { state: 'completado', label: 'Hecho' },
    { state: 'omitido', label: 'No fui' },
  ],
  completado: [{ state: 'confirmado', label: 'Deshacer' }],
  omitido: [{ state: 'propuesto', label: 'Recuperar' }],
  bloqueado: [{ state: 'propuesto', label: 'Desbloquear' }],
};

/** Botones para mover un evento de estado. Cada uno es su propio formulario. */
export function EventStateButtons({ eventId, state }: { eventId: string; state: CalendarEventState }) {
  const [result, action] = useActionState(setEventStateAction, idleState);

  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex flex-wrap gap-1.5">
        {SIGUIENTE[state].map((opcion) => (
          <form action={action} key={opcion.state}>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="state" value={opcion.state} />
            <button
              type="submit"
              className="rounded-lg border border-ink-700 px-2.5 py-1 text-xs text-ink-300 transition-colors hover:border-ink-500 hover:text-ink-50"
            >
              {opcion.label}
            </button>
          </form>
        ))}
      </div>
      {result.status === 'error' ? <p className="text-xs text-danger-500">{result.message}</p> : null}
    </div>
  );
}
