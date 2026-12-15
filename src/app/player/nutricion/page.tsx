import { requireAthlete } from '@/lib/auth/guards';
import { MENU_FROM, MENU_SOURCE_ID, MENU_TO, menusBetween } from '@/lib/nutrition/menus';
import { sourceById } from '@/lib/science/sources';
import { endOfWeek, formatLongDate, startOfWeek, todayKey } from '@/lib/domain/datetime';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives';

export const metadata = { title: 'Nutrición' };

const ESTRUCTURA = [
  { hora: 'Mañana', texto: 'Desayuno antes de salir.' },
  { hora: 'Patio', texto: 'Algo ligero a media mañana.' },
  { hora: '14:20', texto: 'Comida en el colegio.' },
  { hora: '17:30–18:00', texto: 'Merienda, antes de entrenar.' },
  { hora: 'Al volver', texto: 'Cena completa.' },
];

export default async function PlayerNutricionPage() {
  await requireAthlete();
  const today = todayKey();
  const semana = menusBetween(startOfWeek(today), endOfWeek(today));
  const fuente = sourceById(MENU_SOURCE_ID);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nutrición"
        description="Comer para rendir. Adáptalo al apetito, a lo que haya y al horario real."
      />

      <Card>
        <CardHeader title="Tu semana" subtitle={semana.length > 0 ? 'Comedor y propuestas de casa' : undefined} />
        {semana.length === 0 ? (
          <EmptyState
            title="Sin menú publicado para esta semana"
            description={`Sólo hay menú publicado del ${formatLongDate(MENU_FROM)} al ${formatLongDate(MENU_TO)}. Fuera de esas fechas no se inventa nada: pide el menú al colegio cuando lo publique.`}
          />
        ) : (
          <ul className="divide-y divide-ink-800">
            {semana.map((dia) => (
              <li key={dia.date} className={dia.date === today ? 'rounded-xl bg-volt-500/[0.06] px-3 -mx-3 py-3' : 'py-3'}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink-50">{formatLongDate(dia.date)}</p>
                  <Badge tone={dia.origin === 'comedor' ? 'data' : 'neutral'}>
                    {dia.origin === 'comedor' ? 'Comedor' : 'Propuesta de casa'}
                  </Badge>
                  {dia.date === today ? <Badge tone="volt">Hoy</Badge> : null}
                </div>
                <p className="mt-1.5 text-sm text-ink-200">{dia.lunch}</p>
                <p className="mt-1 text-sm text-ink-400">{dia.afternoon}</p>
                {dia.note ? <p className="mt-1.5 text-sm text-amber-glow">{dia.note}</p> : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-ink-500">
          Lo marcado como comedor viene del menú del centro
          {fuente ? ` (${fuente.id} · ${fuente.authors})` : ''}. Lo demás es una propuesta de casa. Hay menú publicado
          hasta el {formatLongDate(MENU_TO)}; después, este documento no trae nada y no se extrapola a enero.
        </p>
      </Card>

      <Card>
        <CardHeader title="Estructura del día" subtitle="Orientativa, no una dieta prescrita" />
        <ul className="divide-y divide-ink-800">
          {ESTRUCTURA.map((bloque) => (
            <li key={bloque.hora} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <span className="shrink-0 font-medium text-ink-300">{bloque.hora}</span>
              <span className="text-right text-ink-400">{bloque.texto}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHeader title="Día de partido, cuando esté autorizado" />
        <p className="text-sm text-ink-300">
          Comida habitual y conocida unas horas antes. Merienda fácil de digerir aproximadamente 1,5–2 h antes, si
          encaja con el horario y el apetito. Agua en las pausas y comida completa después. Si el partido es muy
          temprano, elige una alternativa habitual que toleres bien.
        </p>
        <p className="mt-3 text-sm text-ink-400">
          No uses la comida como premio por jugar ni la reduzcas en días de descanso. No se toman suplementos para
          los calambres: eso se habla en la consulta.
        </p>
      </Card>
    </div>
  );
}
