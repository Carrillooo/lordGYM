'use client';

import { useActionState } from 'react';
import { importCalendarAction } from '@/lib/actions/calendar-import';
import { idleCalendarImportState } from '@/lib/actions/import-state';
import { Alert, Badge, Card, CardHeader } from '@/components/ui/primitives';
import { Field, Input, SubmitButton, Textarea } from '@/components/ui/form';
import { formatLongDate, utcToZonedTime } from '@/lib/domain/datetime';

const EJEMPLO = `fecha,hora,fin,titulo,lugar,tipo
2027-01-10,12:00,13:30,Partido contra el Vic,Vic,partido
2027-01-12,19:45,21:00,Entrenamiento,Centelles,entrenamiento`;

/** Importación de calendario en dos pasos: ver y luego guardar. */
export function CalendarImport() {
  const [state, action] = useActionState(importCalendarAction, idleCalendarImportState);

  return (
    <Card className="p-4">
      <CardHeader
        title="Importar calendario"
        subtitle="Un .ics exportado del calendario, o un CSV con fecha, hora, titulo, lugar y tipo."
      />

      <form action={action} className="mt-4 space-y-4">
        <Field label="Fichero" htmlFor="cal-file">
          <Input id="cal-file" name="file" type="file" accept=".ics,.csv,text/calendar,text/csv" className="py-2.5" />
        </Field>

        <Field label="O pégalo aquí" htmlFor="cal-text">
          <Textarea
            id="cal-text"
            name="text"
            rows={5}
            placeholder={EJEMPLO}
            defaultValue={state.status === 'preview' ? state.text : ''}
            className="font-mono text-xs"
          />
        </Field>

        {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
        {state.status === 'done' ? <Alert tone="success">{state.message}</Alert> : null}

        {state.rejected && state.rejected.length > 0 ? (
          <div className="rounded-xl border border-amber-glow/30 bg-amber-glow/5 p-3">
            <p className="text-sm font-medium text-amber-glow">
              {state.rejected.length} sin importar
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-ink-400">
              {state.rejected.slice(0, 12).map((fila, indice) => (
                <li key={`${fila.reference}-${indice}`}>
                  {fila.reference}: {fila.reason}
                </li>
              ))}
            </ul>
            {state.rejected.length > 12 ? (
              <p className="mt-1 text-xs text-ink-500">Y {state.rejected.length - 12} más.</p>
            ) : null}
          </div>
        ) : null}

        {state.status === 'preview' && state.events ? (
          <div className="space-y-2">
            <p className="text-sm text-ink-300">{state.message}</p>
            <ul className="divide-y divide-ink-800 rounded-xl border border-ink-800 px-3">
              {state.events.slice(0, 15).map((evento) => (
                <li key={evento.externalId} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink-100">{evento.title}</span>
                    {evento.cancelled ? <Badge tone="danger">Cancelado</Badge> : null}
                  </div>
                  <p className="text-xs text-ink-500">
                    {formatLongDate(evento.date)}
                    {evento.allDay ? ' · todo el día' : ` · ${utcToZonedTime(evento.startsAt)}`}
                    {evento.location ? ` · ${evento.location}` : ''}
                  </p>
                </li>
              ))}
            </ul>
            {state.events.length > 15 ? (
              <p className="text-xs text-ink-500">Y {state.events.length - 15} eventos más.</p>
            ) : null}
            <input type="hidden" name="format" value={state.format ?? ''} />
            <input type="hidden" name="confirm" value="si" />
            <SubmitButton>Guardar estos eventos</SubmitButton>
          </div>
        ) : (
          <SubmitButton variant="secondary">Ver qué entraría</SubmitButton>
        )}
      </form>

      <p className="mt-4 text-xs text-ink-500">
        Todo entra como propuesto: confirmarlo es cosa tuya, no del fichero. Reimportar no duplica, y lo que ya esté
        completado no se toca. Una cancelación se marca, no borra el día.
      </p>
    </Card>
  );
}
