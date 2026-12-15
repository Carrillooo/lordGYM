'use client';

import { useActionState, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import type { WellnessLogRow } from '@/types/db';
import { saveWellnessAction } from '@/lib/actions/player';
import { idleState } from '@/lib/actions/state';
import { Alert, Card, CardHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/form';
import { cn } from '@/lib/cn';

/**
 * Check-in diario en la escala 0–10 del manual (documento 05).
 *
 * Dos reglas gobiernan esta pantalla:
 *
 * 1. Lo que no se midió se deja en blanco. Cada medida trae un «—» que la
 *    vacía, y lo vacío se guarda como nulo, no como cero. Un cero dice «no me
 *    dolía nada»; un hueco dice «no lo apunté». No son lo mismo.
 * 2. El dolor va por zona y no se suma. Cada pie y el muslo derecho son tres
 *    datos distintos, porque es justo la distinción que una consulta necesita.
 */

const NOTAS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

type Medida = 'sleep' | 'energy' | 'fatigue' | 'painFootLeft' | 'painFootRight' | 'painThighRight';

const ESFUERZO: { name: Medida; label: string; hint: string }[] = [
  { name: 'sleep', label: 'Calidad del sueño', hint: '0 = fatal · 10 = perfecto' },
  { name: 'energy', label: 'Energía', hint: '0 = sin nada · 10 = a tope' },
  { name: 'fatigue', label: 'Fatiga', hint: '0 = fresco · 10 = reventado' },
];

const DOLOR: { name: Medida; label: string }[] = [
  { name: 'painFootLeft', label: 'Pie izquierdo' },
  { name: 'painFootRight', label: 'Pie derecho' },
  { name: 'painThighRight', label: 'Muslo derecho' },
];

/** Fila de 0 a 10 con un «—» que la deja sin dato. */
function Escala({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-ink-400">{label}</p>
      {hint ? <p className="mb-2 text-xs text-ink-500">{hint}</p> : <div className="mb-2" />}
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        <button
          type="button"
          role="radio"
          aria-checked={value === null}
          aria-label="Sin dato"
          onClick={() => onChange(null)}
          className={cn(
            'h-9 min-w-9 rounded-lg border px-2 text-sm font-medium transition-all active:scale-95',
            value === null
              ? 'border-ink-500 bg-ink-700 text-ink-100'
              : 'border-ink-700 bg-ink-900 text-ink-500 hover:border-ink-600',
          )}
        >
          —
        </button>
        {NOTAS.map((nota) => (
          <button
            key={nota}
            type="button"
            role="radio"
            aria-checked={value === nota}
            onClick={() => onChange(nota)}
            className={cn(
              'h-9 min-w-9 rounded-lg border px-2 text-sm font-medium transition-all active:scale-95',
              value === nota
                ? 'border-volt-500 bg-volt-500 text-ink-950'
                : 'border-ink-700 bg-ink-900 text-ink-300 hover:border-ink-600',
            )}
          >
            {nota}
          </button>
        ))}
      </div>
    </div>
  );
}

export function WellnessForm({ today, existing }: { today: string; existing: WellnessLogRow | null }) {
  const [state, formAction] = useActionState(saveWellnessAction, idleState);

  // Un check-in viejo se tomó de 1 a 5: sus notas no se arrastran a esta
  // pantalla, porque un 4 sobre 5 no es un 8 sobre 10.
  const previo = existing?.scale === '0-10' ? existing : null;

  const [horas, setHoras] = useState<string>(previo?.sleep_hours === null || previo === null ? '' : String(previo.sleep_hours));
  const [notas, setNotas] = useState<Record<Medida, number | null>>({
    sleep: previo?.sleep ?? null,
    energy: previo?.energy ?? null,
    fatigue: previo?.fatigue ?? null,
    painFootLeft: previo?.pain_foot_left ?? null,
    painFootRight: previo?.pain_foot_right ?? null,
    painThighRight: previo?.pain_thigh_right ?? null,
  });
  const [calambre, setCalambre] = useState<'si' | 'no' | ''>(
    previo?.cramp === true ? 'si' : previo?.cramp === false ? 'no' : '',
  );

  const poner = (name: Medida) => (value: number | null) =>
    setNotas((actual) => ({ ...actual, [name]: value }));

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-teal-glow" />
            Check-in diario
          </span>
        }
        subtitle={
          existing
            ? existing.scale === '0-10'
              ? 'Ya lo has enviado hoy. Puedes actualizarlo.'
              : 'El de hoy se guardó en la escala antigua de 1 a 5. Si lo vuelves a enviar, pasa a 0–10.'
            : 'Rellena sólo lo que sepas. Lo que dejes en blanco se guarda como «sin dato».'
        }
      />

      <form action={formAction} className="space-y-5">
        <input type="hidden" name="date" value={today} />
        {(Object.keys(notas) as Medida[]).map((name) => (
          <input key={name} type="hidden" name={name} value={notas[name] === null ? '' : String(notas[name])} />
        ))}
        <input type="hidden" name="cramp" value={calambre} />

        <label className="block">
          <span className="block text-xs font-medium uppercase tracking-wider text-ink-400">Horas dormidas</span>
          <span id="horas-ayuda" className="mb-2 block text-xs text-ink-500">Las reales, no las que tocaban.</span>
          {/*
            `type="text"` a propósito. Con `type="number"` el navegador tira la
            coma, que es justo la tecla que ofrece un teclado español, y el
            campo se queda vacío sin decir nada: se perdería la noche entera.
            Aquí se admiten coma y punto, y el servidor normaliza.
          */}
          <input
            name="sleepHours"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={horas}
            onChange={(event) => setHoras(event.target.value.replace(/[^0-9.,]/g, '').slice(0, 4))}
            placeholder="Por ejemplo 6,5"
            aria-describedby="horas-ayuda"
            className="w-full rounded-xl border border-ink-700 bg-ink-900 px-3.5 py-2.5 text-ink-50 placeholder:text-ink-500 focus:border-volt-500 focus:outline-none"
          />
        </label>

        {ESFUERZO.map((medida) => (
          <Escala
            key={medida.name}
            label={medida.label}
            hint={medida.hint}
            value={notas[medida.name]}
            onChange={poner(medida.name)}
          />
        ))}

        <div className="space-y-4 rounded-xl border border-ink-800 p-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-ink-400">Dolor por zona</p>
            <p className="text-xs text-ink-500">
              Cada zona va por separado y no se suman: 0 es «no me duele», en blanco es «no lo he mirado».
            </p>
          </div>
          {DOLOR.map((zona) => (
            <Escala key={zona.name} label={zona.label} value={notas[zona.name]} onChange={poner(zona.name)} />
          ))}
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-400">¿Algún calambre hoy?</p>
          <p className="mb-2 text-xs text-ink-500">
            Si ha habido, apúntalo con detalle en Salud: dónde, en qué postura, cuánto duró y con qué se pasó.
          </p>
          <div className="flex gap-2" role="radiogroup" aria-label="Calambre">
            {[
              { value: 'si' as const, label: 'Sí' },
              { value: 'no' as const, label: 'No' },
              { value: '' as const, label: 'Sin dato' },
            ].map((opcion) => (
              <button
                key={opcion.label}
                type="button"
                role="radio"
                aria-checked={calambre === opcion.value}
                onClick={() => setCalambre(opcion.value)}
                className={cn(
                  'h-11 flex-1 rounded-xl border text-sm font-medium transition-all active:scale-95',
                  calambre === opcion.value
                    ? 'border-volt-500 bg-volt-500 text-ink-950'
                    : 'border-ink-700 bg-ink-900 text-ink-300 hover:border-ink-600',
                )}
              >
                {opcion.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-ink-400">Comentario</span>
          <textarea
            name="note"
            rows={2}
            defaultValue={existing?.note ?? ''}
            placeholder="Algo que deba saber tu entrenador."
            className="w-full rounded-xl border border-ink-700 bg-ink-900 px-3.5 py-2.5 text-ink-50 placeholder:text-ink-500 focus:border-volt-500 focus:outline-none"
          />
        </label>

        {state.status === 'error' ? <Alert>{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}

        <SubmitButton size="lg" className="w-full" pendingLabel="Guardando…">
          {existing ? 'Actualizar check-in' : 'Enviar check-in'}
        </SubmitButton>
      </form>
    </Card>
  );
}
