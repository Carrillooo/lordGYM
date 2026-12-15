import { requireAthlete } from '@/lib/auth/guards';
import { ensureManualMenus, menuCoverage, menusBetweenFor } from '@/lib/services/school-menus';
import { MENU_SOURCE_ID } from '@/lib/nutrition/menus';
import { sourceById } from '@/lib/science/sources';
import { endOfWeek, formatLongDate, startOfWeek, todayKey } from '@/lib/domain/datetime';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives';
import { MenuImport } from '@/components/player/menu-import';

export const metadata = { title: 'Nutrición' };

const ESTRUCTURA = [
  { hora: 'Mañana', texto: 'Desayuno antes de salir.' },
  { hora: 'Patio', texto: 'Algo ligero a media mañana.' },
  { hora: '14:20', texto: 'Comida en el colegio.' },
  { hora: '17:30–18:00', texto: 'Merienda, antes de entrenar.' },
  { hora: 'Al volver', texto: 'Cena completa.' },
];

export default async function PlayerNutricionPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();

  // El menú publicado del manual se carga una vez; es idempotente.
  await ensureManualMenus(athlete.id);

  const [semana, cobertura] = await Promise.all([
    menusBetweenFor(athlete.id, startOfWeek(today), endOfWeek(today)),
    menuCoverage(athlete.id),
  ]);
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
            title="Sin menú para esta semana"
            description={
              cobertura
                ? `Lo que hay importado va del ${formatLongDate(cobertura.from)} al ${formatLongDate(cobertura.to)}. Fuera de ahí no se inventa nada: importa el menú cuando el colegio lo publique.`
                : 'Todavía no hay ningún menú importado. Sube el CSV que publique el colegio.'
            }
          />
        ) : (
          <ul className="divide-y divide-ink-800">
            {semana.map((dia) => (
              <li
                key={dia.id}
                className={dia.date === today ? '-mx-3 rounded-xl bg-volt-500/[0.06] px-3 py-3' : 'py-3'}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink-50">{formatLongDate(dia.date)}</p>
                  <Badge tone={dia.origin === 'comedor' ? 'data' : 'neutral'}>
                    {dia.origin === 'comedor' ? 'Comedor' : 'Propuesta de casa'}
                  </Badge>
                  {dia.date === today ? <Badge tone="volt">Hoy</Badge> : null}
                </div>
                <p className="mt-1.5 text-sm text-ink-200">{dia.lunch}</p>
                {dia.afternoon ? <p className="mt-1 text-sm text-ink-400">{dia.afternoon}</p> : null}
                {dia.note ? <p className="mt-1.5 text-sm text-amber-glow">{dia.note}</p> : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-ink-500">
          Lo marcado como comedor viene del menú del centro
          {fuente ? ` (${fuente.id} · ${fuente.authors})` : ''}. Lo demás es una propuesta de casa.
          {cobertura
            ? ` Hay menú del ${formatLongDate(cobertura.from)} al ${formatLongDate(cobertura.to)}; fuera de ahí, nada, y no se extrapola.`
            : ''}
        </p>
      </Card>

      <MenuImport />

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
