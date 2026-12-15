'use client';

import { useActionState, useState } from 'react';
import { saveMatchAction } from '@/lib/actions/matches';
import { idleState } from '@/lib/actions/state';
import { Alert, Card, CardHeader } from '@/components/ui/primitives';
import { Field, Input, Select, SubmitButton, Textarea } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import type { MatchLogRow } from '@/types/db';

const CONTADORES = [
  { name: 'goals', label: 'Goles' },
  { name: 'shotAttempts', label: 'Tiros intentados' },
  { name: 'shotsOnGoal', label: 'Tiros a portería' },
  { name: 'cleanSteals', label: 'Robos limpios' },
  { name: 'failedSteals', label: 'Robos fallidos' },
  { name: 'fouls', label: 'Faltas' },
  { name: 'cards', label: 'Tarjetas' },
] as const;

const COLUMNA: Record<(typeof CONTADORES)[number]['name'], keyof MatchLogRow> = {
  goals: 'goals',
  shotAttempts: 'shot_attempts',
  shotsOnGoal: 'shots_on_goal',
  cleanSteals: 'clean_steals',
  failedSteals: 'failed_steals',
  fouls: 'fouls',
  cards: 'cards',
};

/**
 * Ficha de partido.
 *
 * Todo campo numérico se puede dejar vacío: si no hay vídeo ni minutos
 * fiables, el dato queda como desconocido y la aplicación no calcula tasas
 * con él.
 */
export function MatchForm({ today, match }: { today: string; match?: MatchLogRow }) {
  const [state, action] = useActionState(saveMatchAction, idleState);
  const [abierto, setAbierto] = useState(Boolean(match));

  if (!abierto) {
    return (
      <Button variant="secondary" className="w-full" onClick={() => setAbierto(true)}>
        Añadir un partido
      </Button>
    );
  }

  const valor = (campo: keyof MatchLogRow): string => {
    const dato = match?.[campo];
    return dato === null || dato === undefined ? '' : String(dato);
  };

  return (
    <Card className="p-4">
      <CardHeader
        title={match ? 'Editar partido' : 'Nuevo partido'}
        subtitle="Deja vacío lo que no sepas. Un hueco no es un cero."
      />
      <form action={action} className="mt-4 space-y-4">
        {match ? <input type="hidden" name="matchId" value={match.id} /> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" htmlFor="match-date" error={state.fieldErrors?.date}>
            <Input id="match-date" name="date" type="date" defaultValue={match?.date ?? today} required />
          </Field>
          <Field label="Rival" htmlFor="match-opponent" error={state.fieldErrors?.opponent}>
            <Input id="match-opponent" name="opponent" defaultValue={match?.opponent ?? ''} required />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Categoría" htmlFor="match-category" hint="Se guarda por partido">
            <Input id="match-category" name="category" placeholder="Juvenil Plata" defaultValue={match?.category ?? ''} />
          </Field>
          <Field label="Competición" htmlFor="match-competition">
            <Input id="match-competition" name="competition" defaultValue={match?.competition ?? ''} />
          </Field>
          <Field label="Dónde" htmlFor="match-home">
            <Select id="match-home" name="home" defaultValue={match?.home === null || match?.home === undefined ? '' : match.home ? 'si' : 'no'}>
              <option value="">Sin dato</option>
              <option value="si">En casa</option>
              <option value="no">Fuera</option>
            </Select>
          </Field>
        </div>

        <Field label="Minutos aproximados" htmlFor="match-minutes" hint="Vacío si no son fiables">
          <Input id="match-minutes" name="minutes" type="number" min={0} max={300} inputMode="numeric" defaultValue={valor('minutes')} />
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CONTADORES.map((campo) => (
            <Field key={campo.name} label={campo.label} htmlFor={`match-${campo.name}`}>
              <Input
                id={`match-${campo.name}`}
                name={campo.name}
                type="number"
                min={0}
                inputMode="numeric"
                defaultValue={valor(COLUMNA[campo.name])}
              />
            </Field>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="RPE 0–10" htmlFor="match-rpe">
            <Input id="match-rpe" name="rpe" type="number" min={0} max={10} inputMode="numeric" defaultValue={valor('rpe')} />
          </Field>
          <Field label="Dolor antes" htmlFor="match-pain-before">
            <Input id="match-pain-before" name="painBefore" type="number" min={0} max={10} inputMode="numeric" defaultValue={valor('pain_before')} />
          </Field>
          <Field label="Durante" htmlFor="match-pain-during">
            <Input id="match-pain-during" name="painDuring" type="number" min={0} max={10} inputMode="numeric" defaultValue={valor('pain_during')} />
          </Field>
          <Field label="Después" htmlFor="match-pain-after">
            <Input id="match-pain-after" name="painAfter" type="number" min={0} max={10} inputMode="numeric" defaultValue={valor('pain_after')} />
          </Field>
        </div>

        <Field label="Notas" htmlFor="match-note">
          <Textarea id="match-note" name="note" rows={2} defaultValue={match?.note ?? ''} />
        </Field>

        {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}

        <div className="flex gap-2">
          <SubmitButton>Guardar</SubmitButton>
          {match ? null : (
            <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>
              Cerrar
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
