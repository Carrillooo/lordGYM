'use client';

import { useActionState, useState } from 'react';
import { saveSymptomAction } from '@/lib/actions/player';
import { idleState } from '@/lib/actions/state';
import { Alert, Card, CardHeader } from '@/components/ui/primitives';
import { Field, Input, Select, SubmitButton, Textarea } from '@/components/ui/form';
import { Button } from '@/components/ui/button';

const REGIONES = [
  { value: 'pie_izquierdo', label: 'Pie izquierdo' },
  { value: 'pie_derecho', label: 'Pie derecho' },
  { value: 'muslo_derecho', label: 'Muslo derecho' },
  { value: 'muslo_izquierdo', label: 'Muslo izquierdo' },
  { value: 'gemelo_derecho', label: 'Gemelo derecho' },
  { value: 'gemelo_izquierdo', label: 'Gemelo izquierdo' },
  { value: 'otra', label: 'Otra zona' },
] as const;

const TIPOS = [
  { value: 'calambre', label: 'Calambre' },
  { value: 'dolor', label: 'Dolor' },
  { value: 'presion', label: 'Presión' },
  { value: 'quemazon', label: 'Quemazón' },
  { value: 'hormigueo', label: 'Hormigueo' },
  { value: 'otro', label: 'Otro' },
] as const;

const ACOMPANAN = [
  { name: 'tingling', label: 'Hormigueo' },
  { name: 'weakness', label: 'Debilidad' },
  { name: 'swelling', label: 'Hinchazón' },
] as const;

/**
 * Registro de un síntoma.
 *
 * La intensidad y la duración se dejan vacías a propósito si no se saben: un
 * hueco se guarda como nulo, nunca como cero.
 */
export function SymptomForm({ today }: { today: string }) {
  const [state, action] = useActionState(saveSymptomAction, idleState);
  const [abierto, setAbierto] = useState(false);

  if (!abierto) {
    return (
      <Button variant="secondary" className="w-full" onClick={() => setAbierto(true)}>
        Registrar un síntoma
      </Button>
    );
  }

  return (
    <Card className="p-4">
      <CardHeader
        title="Registrar un síntoma"
        subtitle="Sólo cuando aparezca por su cuenta. No lo provoques para medirlo."
      />
      <form action={action} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" htmlFor="symptom-date" error={state.fieldErrors?.date}>
            <Input id="symptom-date" name="date" type="date" defaultValue={today} required />
          </Field>
          <Field label="Hora aproximada" htmlFor="symptom-time" hint="Si la recuerdas">
            <Input id="symptom-time" name="time" type="time" />
          </Field>
        </div>

        <Field label="Qué estabas haciendo" htmlFor="symptom-activity">
          <Input id="symptom-activity" name="activity" placeholder="Entrenamiento, partido, andando, en reposo…" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Zona" htmlFor="symptom-region">
            <Select id="symptom-region" name="region" defaultValue="pie_derecho">
              {REGIONES.map((region) => (
                <option key={region.value} value={region.value}>
                  {region.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo" htmlFor="symptom-kind">
            <Select id="symptom-kind" name="kind" defaultValue="calambre">
              {TIPOS.map((tipo) => (
                <option key={tipo.value} value={tipo.value}>
                  {tipo.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Intensidad 0–10"
            htmlFor="symptom-intensity"
            hint="Déjalo vacío si no lo valoraste"
            error={state.fieldErrors?.intensity}
          >
            <Input id="symptom-intensity" name="intensity" type="number" min={0} max={10} inputMode="numeric" />
          </Field>
          <Field
            label="Duración en minutos"
            htmlFor="symptom-duration"
            hint="Vacío si no lo sabes"
            error={state.fieldErrors?.durationMinutes}
          >
            <Input id="symptom-duration" name="durationMinutes" type="number" min={0} inputMode="numeric" />
          </Field>
        </div>

        <Field label="Qué ocurrió al parar" htmlFor="symptom-stopping">
          <Input id="symptom-stopping" name="onStopping" placeholder="Cambié de postura y cedió, siguió igual…" />
        </Field>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium uppercase tracking-wider text-ink-400">Lo acompañaba</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {ACOMPANAN.map((campo) => (
              <label key={campo.name} className="flex items-center gap-2.5 text-sm text-ink-200">
                <input
                  type="checkbox"
                  name={campo.name}
                  className="h-4 w-4 rounded border-ink-700 bg-ink-900 accent-volt-500"
                />
                {campo.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-500">Marca sólo lo que notaste. Lo que dejes sin marcar queda sin dato.</p>
        </fieldset>

        <Field label="Calzado, cordones, superficie" htmlFor="symptom-footwear">
          <Input id="symptom-footwear" name="footwear" placeholder="Patines apretados, pista, zapatillas nuevas…" />
        </Field>

        <Field label="Nota" htmlFor="symptom-note">
          <Textarea id="symptom-note" name="note" rows={2} />
        </Field>

        {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}

        <div className="flex gap-2">
          <SubmitButton>Guardar</SubmitButton>
          <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>
            Cerrar
          </Button>
        </div>
      </form>
    </Card>
  );
}
