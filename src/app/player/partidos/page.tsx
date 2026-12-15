import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAthlete } from '@/lib/auth/guards';
import { listMatches } from '@/lib/services/matches';
import { groupByCategory, totalOf } from '@/lib/domain/match';
import { formatLongDate, todayKey } from '@/lib/domain/datetime';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives';
import { MatchForm } from '@/components/player/match-form';

export const metadata = { title: 'Partidos' };

export default async function PlayerPartidosPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();
  const matches = await listMatches(athlete.id, 365, today);
  const porCategoria = groupByCategory(matches);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Partidos"
        description="Lo que apuntes aquí es tuyo. Deja vacío lo que no sepas en lugar de poner un cero."
      />

      <MatchForm today={today} />

      {matches.length === 0 ? (
        <EmptyState
          title="Sin partidos registrados"
          description="Cuando juegues uno, añádelo aquí con los minutos y lo que recuerdes."
        />
      ) : (
        [...porCategoria.entries()].map(([categoria, lista]) => {
          const goles = totalOf(lista, 'goals');
          const minutos = totalOf(lista, 'minutes');
          return (
            <Card key={categoria}>
              <CardHeader
                title={categoria}
                subtitle={`${lista.length} ${lista.length === 1 ? 'partido' : 'partidos'}`}
              />
              <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-400">
                <span>
                  Goles: {goles.total === null ? 'sin datos' : goles.total}
                  {goles.total !== null && goles.covered < goles.matches
                    ? ` · en ${goles.covered} de ${goles.matches}`
                    : ''}
                </span>
                <span>
                  Minutos: {minutos.total === null ? 'sin datos' : minutos.total}
                  {minutos.total !== null && minutos.covered < minutos.matches
                    ? ` · en ${minutos.covered} de ${minutos.matches}`
                    : ''}
                </span>
              </div>
              <ul className="divide-y divide-ink-800">
                {lista.map((match) => (
                  <li key={match.id}>
                    <Link
                      href={`/player/partidos/${match.id}`}
                      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-ink-800"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink-50">{match.opponent}</span>
                          {match.home === null ? null : (
                            <Badge tone="neutral">{match.home ? 'Casa' : 'Fuera'}</Badge>
                          )}
                        </span>
                        <span className="block text-xs text-ink-500">
                          {formatLongDate(match.date)}
                          {match.minutes === null ? ' · minutos sin dato' : ` · ${match.minutes} min`}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-600" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })
      )}

      {porCategoria.size > 1 ? (
        <p className="text-xs text-ink-500">
          Los totales van separados por categoría a propósito: un cambio de categoría no es una caída de rendimiento,
          y mezclarlos daría una comparación falsa.
        </p>
      ) : null}
    </div>
  );
}
