import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAthlete } from '@/lib/auth/guards';
import { matchDetail } from '@/lib/services/matches';
import { deleteMatchAction } from '@/lib/actions/matches';
import { REVIEW_PROMPTS, per10Minutes, shootingAccuracy, stealSuccess } from '@/lib/domain/match';
import { formatLongDate, todayKey } from '@/lib/domain/datetime';
import { Card, CardHeader, PageHeader, Stat } from '@/components/ui/primitives';
import { MatchForm } from '@/components/player/match-form';
import { MatchReview } from '@/components/player/match-review';

export const metadata = { title: 'Partido' };

export default async function PlayerPartidoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { athlete } = await requireAthlete();
  const detail = await matchDetail(athlete.id, id);
  if (!detail) notFound();

  const { match, reviews } = detail;
  const acierto = shootingAccuracy(match);
  const robos = stealSuccess(match);
  const robosPor10 = per10Minutes(match.clean_steals, match.minutes);
  const respuesta = new Map(reviews.map((review) => [review.situation, review.answer]));

  return (
    <div className="space-y-5">
      <Link
        href="/player/partidos"
        className="inline-flex items-center gap-2 text-sm text-ink-400 transition-colors hover:text-ink-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Partidos
      </Link>

      <PageHeader
        title={match.opponent}
        description={`${formatLongDate(match.date)}${match.category ? ` · ${match.category}` : ''}`}
      />

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Goles" value={match.goals === null ? '—' : match.goals} />
        <Stat
          label="Minutos"
          value={match.minutes === null ? '—' : match.minutes}
          unit={match.minutes === null ? undefined : 'min'}
        />
        <Stat label="RPE" value={match.rpe === null ? '—' : match.rpe} />
      </div>

      <Card>
        <CardHeader title="Tasas" subtitle="Sólo se calculan si se conoce el denominador" />
        <dl className="space-y-2.5 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-ink-400">Acierto de tiro</dt>
            <dd className="text-ink-100">
              {acierto === null ? (
                <span className="text-ink-500">sin intentos registrados</span>
              ) : (
                `${acierto}% · ${match.shots_on_goal} de ${match.shot_attempts}`
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-ink-400">Robos limpios</dt>
            <dd className="text-ink-100">
              {robos === null ? (
                <span className="text-ink-500">faltan limpios o fallidos</span>
              ) : (
                `${robos}% de los intentos`
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-ink-400">Robos por 10 min</dt>
            <dd className="text-ink-100">
              {robosPor10 === null ? (
                <span className="text-ink-500">sin minutos fiables</span>
              ) : (
                robosPor10.toString().replace('.', ',')
              )}
            </dd>
          </div>
        </dl>
        {match.pain_before !== null || match.pain_during !== null || match.pain_after !== null ? (
          <p className="mt-4 text-sm text-ink-400">
            Dolor: antes {match.pain_before ?? '—'} · durante {match.pain_during ?? '—'} · después{' '}
            {match.pain_after ?? '—'}
          </p>
        ) : null}
        {match.note ? <p className="mt-3 text-sm text-ink-300">{match.note}</p> : null}
      </Card>

      <Card>
        <CardHeader
          title="Revisar el vídeo"
          subtitle="Tres acciones defensivas y dos ofensivas, si tienes vídeo tuyo"
        />
        <div className="divide-y divide-ink-800">
          {REVIEW_PROMPTS.map((prompt) => (
            <MatchReview
              key={prompt.situation}
              matchId={match.id}
              prompt={prompt}
              answer={respuesta.get(prompt.situation) ?? null}
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-500">
          Son preguntas para ti, sobre tu propio vídeo. Aquí no se emite ningún dictamen arbitral: la regla aplicable
          se revisa con el entrenador. No subas vídeo de otros jugadores.
        </p>
      </Card>

      <MatchForm today={todayKey()} match={match} />

      <form action={deleteMatchAction}>
        <input type="hidden" name="matchId" value={match.id} />
        <button type="submit" className="text-sm text-ink-500 transition-colors hover:text-danger-500">
          Borrar este partido
        </button>
      </form>
    </div>
  );
}
