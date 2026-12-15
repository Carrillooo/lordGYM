import { requireAthlete } from '@/lib/auth/guards';
import { eventsBetween, hasAnyEvent } from '@/lib/services/calendar-events';
import { findOverlaps, matchDayNotes } from '@/lib/calendar/classify';
import {
  addDays,
  endOfWeek,
  formatLongDate,
  startOfWeek,
  todayKey,
  utcToZonedTime,
} from '@/lib/domain/datetime';
import { Badge, Card, CardHeader, EmptyState, PageHeader, type BadgeTone } from '@/components/ui/primitives';
import { CalendarImport } from '@/components/player/calendar-import';
import { EventStateButtons } from '@/components/player/event-state';
import type { CalendarEventRow, CalendarEventState } from '@/types/db';

export const metadata = { title: 'Calendario' };

const ESTADO_TONO: Record<CalendarEventState, BadgeTone> = {
  propuesto: 'neutral',
  confirmado: 'data',
  completado: 'success',
  omitido: 'warning',
  bloqueado: 'danger',
};

const ESTADO_LABEL: Record<CalendarEventState, string> = {
  propuesto: 'Propuesto',
  confirmado: 'Confirmado',
  completado: 'Completado',
  omitido: 'Omitido',
  bloqueado: 'Bloqueado',
};

const TIPO_LABEL: Record<CalendarEventRow['kind'], string> = {
  partido: 'Partido',
  entrenamiento: 'Entrenamiento',
  colegio: 'Colegio',
  otro: 'Otro',
};

export default async function PlayerCalendarioPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();
  const desde = startOfWeek(today);
  const hasta = endOfWeek(addDays(today, 21));

  const [eventos, hayAlguno] = await Promise.all([
    eventsBetween(athlete.id, desde, hasta),
    hasAnyEvent(athlete.id),
  ]);

  const notasMD = new Map(
    matchDayNotes(eventos.filter((evento) => evento.kind === 'partido')).map((nota) => [nota.date, nota]),
  );
  const solapes = new Set(findOverlaps(eventos).flatMap((par) => [par.a, par.b]));

  const porDia = new Map<string, CalendarEventRow[]>();
  for (const evento of eventos) {
    const lista = porDia.get(evento.date);
    if (lista) lista.push(evento);
    else porDia.set(evento.date, [evento]);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calendario"
        description="Las próximas cuatro semanas. Lo importado entra como propuesto hasta que lo confirmes."
      />

      {porDia.size === 0 ? (
        <EmptyState
          title={hayAlguno ? 'Nada en las próximas semanas' : 'Sin datos importados'}
          description={
            hayAlguno
              ? 'Hay eventos guardados, pero ninguno cae en estas cuatro semanas.'
              : 'Todavía no has importado ningún calendario. «Sin datos» no es lo mismo que «no hay nada»: hasta que no importes algo, aquí no se sabe qué tienes.'
          }
        />
      ) : (
        [...porDia.entries()].map(([dia, lista]) => {
          const nota = notasMD.get(dia);
          return (
            <Card key={dia}>
              <CardHeader
                title={formatLongDate(dia)}
                subtitle={dia === today ? 'Hoy' : undefined}
                action={nota ? <Badge tone={nota.offset === 0 ? 'volt' : 'neutral'}>{nota.label}</Badge> : undefined}
              />
              <ul className="divide-y divide-ink-800">
                {lista.map((evento) => (
                  <li key={evento.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          evento.cancelled
                            ? 'text-sm font-medium text-ink-500 line-through'
                            : 'text-sm font-medium text-ink-50'
                        }
                      >
                        {evento.title}
                      </span>
                      <Badge tone={ESTADO_TONO[evento.state]}>{ESTADO_LABEL[evento.state]}</Badge>
                      {evento.cancelled ? <Badge tone="danger">Cancelado</Badge> : null}
                      {solapes.has(evento.id) ? <Badge tone="warning">Se pisa</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {TIPO_LABEL[evento.kind]}
                      {evento.all_day ? ' · todo el día' : ` · ${utcToZonedTime(evento.starts_at)}`}
                      {evento.ends_at && !evento.all_day ? `–${utcToZonedTime(evento.ends_at)}` : ''}
                      {evento.location ? ` · ${evento.location}` : ''}
                    </p>
                    {evento.cancelled ? null : <EventStateButtons eventId={evento.id} state={evento.state} />}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })
      )}

      {solapes.size > 0 ? (
        <p className="text-xs text-amber-glow">
          Hay eventos que se pisan en el tiempo. No se arregla solo: míralo y decide tú cuál va.
        </p>
      ) : null}

      <CalendarImport />
    </div>
  );
}
