import { requireAthlete } from '@/lib/auth/guards';
import { guidanceFor } from '@/lib/services/clinical';
import { painHistory, symptomHistory } from '@/lib/services/wellness';
import { deleteSymptomAction } from '@/lib/actions/player';
import { todayKey, formatLongDate } from '@/lib/domain/datetime';
import { Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { ClinicalStatus, StopRules } from '@/components/clinical/clinical-status';
import { SymptomForm } from '@/components/player/symptom-form';
import type { SymptomEventRow } from '@/types/db';

export const metadata = { title: 'Salud' };

const PREGUNTAS = [
  'Qué actividad puedo hacer ahora y cuál no.',
  'Exploración del pie y del muslo.',
  'Ajuste del calzado y de los patines.',
  'Si hacen falta pruebas adicionales.',
  'Con qué criterios puedo volver a la fuerza y a competir.',
];

const REGION_LABEL: Record<SymptomEventRow['region'], string> = {
  pie_izquierdo: 'Pie izquierdo',
  pie_derecho: 'Pie derecho',
  muslo_derecho: 'Muslo derecho',
  muslo_izquierdo: 'Muslo izquierdo',
  gemelo_derecho: 'Gemelo derecho',
  gemelo_izquierdo: 'Gemelo izquierdo',
  otra: 'Otra zona',
};

const KIND_LABEL: Record<SymptomEventRow['kind'], string> = {
  calambre: 'Calambre',
  dolor: 'Dolor',
  presion: 'Presión',
  quemazon: 'Quemazón',
  hormigueo: 'Hormigueo',
  otro: 'Otro',
};

/** Acompañantes marcados. Lo que quedó sin dato no se dibuja como «no». */
function acompanantes(symptom: SymptomEventRow): string[] {
  return [
    symptom.tingling ? 'hormigueo' : null,
    symptom.weakness ? 'debilidad' : null,
    symptom.swelling ? 'hinchazón' : null,
  ].filter((value): value is string => value !== null);
}

export default async function PlayerSaludPage() {
  const { athlete } = await requireAthlete();
  const today = todayKey();
  const [guidance, symptoms, pains] = await Promise.all([
    guidanceFor(athlete.id),
    symptomHistory(athlete.id, 180, today),
    painHistory(athlete.id, 90, today),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Salud"
        description="Resumen de lo que has registrado, para llevarlo a la consulta. No es un diagnóstico."
      />

      <ClinicalStatus guidance={guidance} />

      <SymptomForm today={today} />

      <Card>
        <CardHeader title="Mapa de síntomas" subtitle={symptoms.length > 0 ? 'Últimos 6 meses' : undefined} />
        {symptoms.length === 0 ? (
          <EmptyState
            title="Sin registros todavía"
            description="Apunta el dolor y los calambres cuando aparezcan por su cuenta. No los provoques para medirlos."
          />
        ) : (
          <ul className="divide-y divide-ink-800">
            {symptoms.map((symptom) => {
              const extras = acompanantes(symptom);
              return (
                <li key={symptom.id} className="py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-100">
                        {KIND_LABEL[symptom.kind]} · {REGION_LABEL[symptom.region]}
                      </p>
                      <p className="text-xs text-ink-500">
                        {formatLongDate(symptom.date)}
                        {symptom.time ? ` · ${symptom.time}` : ''}
                        {symptom.activity ? ` · ${symptom.activity}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-ink-300">
                      {symptom.intensity === null ? 'sin valorar' : `${symptom.intensity}/10`}
                    </span>
                  </div>
                  <dl className="mt-1.5 space-y-0.5 text-ink-400">
                    {symptom.duration_minutes !== null ? (
                      <div>Duró {symptom.duration_minutes} min.</div>
                    ) : null}
                    {symptom.on_stopping ? <div>Al parar: {symptom.on_stopping}</div> : null}
                    {extras.length > 0 ? <div>Con {extras.join(', ')}.</div> : null}
                    {symptom.footwear ? <div>Calzado: {symptom.footwear}</div> : null}
                    {symptom.note ? <div>{symptom.note}</div> : null}
                  </dl>
                  <form action={deleteSymptomAction}>
                    <input type="hidden" name="symptomId" value={symptom.id} />
                    <button type="submit" className="mt-1.5 text-xs text-ink-500 hover:text-danger-500">
                      Borrar
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {pains.length > 0 ? (
        <Card>
          <CardHeader title="Molestias anteriores" subtitle="Registradas en Bienestar" />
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
          <ButtonLink href="/player/wellness" variant="secondary" className="mt-4 w-full">
            Ir a Bienestar
          </ButtonLink>
        </Card>
      ) : null}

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
