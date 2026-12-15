import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { requireAthlete } from '@/lib/auth/guards';
import { painHistory, wellnessHistory, wellnessToday } from '@/lib/services/wellness';
import { todayKey } from '@/lib/domain/datetime';
import { Card, CardHeader, PageHeader } from '@/components/ui/primitives';
import { TrendChart } from '@/components/charts/charts';
import { WellnessForm } from '@/components/player/wellness-form';
import { PainForm } from '@/components/player/pain-form';

export const metadata = { title: 'Bienestar' };

export default async function PlayerWellnessPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();

  const [existing, history, pains] = await Promise.all([
    wellnessToday(athlete.id, today),
    wellnessHistory(athlete.id, 30, today),
    painHistory(athlete.id, 90, today),
  ]);

  // Series para las gráficas: sólo escala 0–10 y sólo días con dato.
  const serie = (campo: (row: (typeof history)[number]) => number | null) =>
    history
      .filter((row) => row.scale === '0-10')
      .flatMap((row) => {
        const value = campo(row);
        return typeof value === 'number' ? [{ date: row.date, value }] : [];
      });
  const fatigas = serie((row) => row.fatigue);
  const sueños = serie((row) => row.sleep);
  const horas = serie((row) => row.sleep_hours);
  const antiguos = history.filter((row) => row.scale !== '0-10').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bienestar"
        description="Tu entrenador usa estos datos para ajustar cargas. Cuanto más honesto, mejor planificación."
      />

      <Link
        href="/player/salud"
        className="flex items-center justify-between rounded-xl border border-ink-800 px-4 py-3 text-sm text-ink-200 transition-colors hover:border-ink-600"
      >
        Resumen para la consulta
        <ArrowRight className="h-4 w-4 text-ink-500" aria-hidden />
      </Link>

      <WellnessForm today={today} existing={existing} />

      {/*
        Las tendencias sólo dibujan los check-ins de 0 a 10 y sólo los días que
        se apuntaron. Unir en una línea una nota de 1–5 con una de 0–10 daría
        una curva falsa, y rellenar los huecos con cero dibujaría un descanso
        perfecto cada día que se olvidó el check-in.
      */}
      {fatigas.length > 1 || sueños.length > 1 ? (
        <Card>
          {fatigas.length > 1 ? (
            <>
              <CardHeader title="Tendencia de fatiga" subtitle="0–10 · últimos 30 días" />
              <TrendChart data={fatigas} color="amber" height={180} variant="line" />
            </>
          ) : null}
          {sueños.length > 1 ? (
            <div className="mt-4">
              <CardHeader title="Calidad del sueño" subtitle="Escala 0–10" className="mb-2" />
              <TrendChart data={sueños} color="teal" height={160} variant="line" />
            </div>
          ) : null}
          {horas.length > 1 ? (
            <div className="mt-4">
              <CardHeader title="Horas dormidas" subtitle="Las reales" className="mb-2" />
              <TrendChart data={horas} color="volt" height={160} variant="line" />
            </div>
          ) : null}
          {antiguos > 0 ? (
            <p className="mt-4 text-xs text-ink-500">
              Hay {antiguos} {antiguos === 1 ? 'check-in' : 'check-ins'} de la escala antigua de 1 a 5 que no entran en
              estas gráficas: no se pueden comparar con los de 0 a 10.
            </p>
          ) : null}
        </Card>
      ) : null}

      <PainForm today={today} history={pains} />
    </div>
  );
}
