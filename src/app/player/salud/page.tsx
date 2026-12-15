import { requireAthlete } from '@/lib/auth/guards';
import { guidanceFor } from '@/lib/services/clinical';
import { painHistory } from '@/lib/services/wellness';
import { todayKey, formatLongDate } from '@/lib/domain/datetime';
import { Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { ClinicalStatus, StopRules } from '@/components/clinical/clinical-status';

export const metadata = { title: 'Salud' };

const PREGUNTAS = [
  'Qué actividad puedo hacer ahora y cuál no.',
  'Exploración del pie y del muslo.',
  'Ajuste del calzado y de los patines.',
  'Si hacen falta pruebas adicionales.',
  'Con qué criterios puedo volver a la fuerza y a competir.',
];

export default async function PlayerSaludPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();
  const [guidance, pains] = await Promise.all([guidanceFor(athlete.id), painHistory(athlete.id, 90, today)]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Salud"
        description="Resumen de lo que has registrado, para llevarlo a la consulta. No es un diagnóstico."
      />

      <ClinicalStatus guidance={guidance} />

      <Card>
        <CardHeader
          title="Lo que has registrado"
          subtitle={pains.length > 0 ? 'Últimos 90 días' : undefined}
        />
        {pains.length === 0 ? (
          <EmptyState
            title="Sin registros todavía"
            description="Apunta el dolor y los calambres cuando aparezcan por su cuenta. No los provoques para medirlos."
          />
        ) : (
          <ul className="divide-y divide-ink-800">
            {pains.map((pain) => (
              <li key={pain.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="text-ink-100">
                    {pain.body_part} · {pain.side}
                  </p>
                  <p className="text-xs text-ink-500">{formatLongDate(pain.date)}</p>
                  {pain.note ? <p className="mt-1 text-ink-400">{pain.note}</p> : null}
                </div>
                <span className="shrink-0 text-ink-300">{pain.intensity}/10</span>
              </li>
            ))}
          </ul>
        )}
        <ButtonLink href="/player/wellness" variant="secondary" className="mt-4 w-full">
          Registrar dolor o calambre
        </ButtonLink>
      </Card>

      <Card>
        <CardHeader title="Qué preguntar" subtitle="Lleva tus patines actuales y comenta el cambio previsto." />
        <ul className="space-y-1.5 text-sm text-ink-300">
          {PREGUNTAS.map((pregunta) => (
            <li key={pregunta}>· {pregunta}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-500">
          No des por supuesta una falta de minerales ni una lesión concreta: eso lo determina la exploración.
        </p>
      </Card>

      <StopRules />
    </div>
  );
}
