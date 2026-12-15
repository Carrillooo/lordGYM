'use client';

import { useActionState, useState } from 'react';
import { saveGuidanceAction } from '@/lib/actions/clinical';
import { idleState } from '@/lib/actions/state';
import { Card, CardHeader, Alert } from '@/components/ui/primitives';
import { Field, Input, Select, SubmitButton, Textarea } from '@/components/ui/form';
import type { ClinicalGuidanceRow } from '@/types/db';

const PERMISOS = [
  { name: 'allowsMaxEffort', label: 'Esfuerzos máximos o casi máximos' },
  { name: 'allowsHeavyStrength', label: 'Fuerza con carga externa' },
  { name: 'allowsPlyometrics', label: 'Pliometría y multisaltos' },
  { name: 'allowsTesting', label: 'Tests físicos' },
] as const;

type PermisoName = (typeof PERMISOS)[number]['name'];

/**
 * Pauta de actividad. La rellena el entrenador con lo que dijo el profesional:
 * no es un formulario para que el jugador se dé permiso a sí mismo.
 */
export function ClinicalGuidanceForm({
  athleteId,
  guidance,
}: {
  athleteId: string;
  guidance: ClinicalGuidanceRow | null;
}) {
  const [state, action] = useActionState(saveGuidanceAction, idleState);
  // Controlado a propósito: si fuera `defaultValue`, un error de validación
  // volvería a pintar el select como «pendiente» y el siguiente envío guardaría
  // «pendiente» sin que nadie lo hubiera pedido.
  const [estado, setEstado] = useState<'pendiente' | 'valorada'>(guidance?.state ?? 'pendiente');
  const valorada = estado === 'valorada';
  const [permisos, setPermisos] = useState<Record<PermisoName, boolean>>({
    allowsMaxEffort: guidance?.allows_max_effort ?? false,
    allowsHeavyStrength: guidance?.allows_heavy_strength ?? false,
    allowsPlyometrics: guidance?.allows_plyometrics ?? false,
    allowsTesting: guidance?.allows_testing ?? false,
  });

  return (
    <Card className="p-4">
      <CardHeader
        title="Pauta de actividad"
        subtitle="Lo que ha dicho un profesional tras la consulta. Hasta entonces, pendiente."
      />
      <form action={action} className="mt-4 space-y-4">
        <input type="hidden" name="athleteId" value={athleteId} />

        <Field label="Estado" htmlFor="state">
          <Select
            id="state"
            name="state"
            value={estado}
            onChange={(event) => setEstado(event.target.value === 'valorada' ? 'valorada' : 'pendiente')}
          >
            <option value="pendiente">Pendiente de valoración</option>
            <option value="valorada">Valorada, con pauta</option>
          </Select>
        </Field>

        {valorada ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fecha de la consulta" htmlFor="assessedOn" error={state.fieldErrors?.assessedOn}>
                <Input id="assessedOn" name="assessedOn" type="date" defaultValue={guidance?.assessed_on ?? ''} />
              </Field>
              <Field label="Profesional" htmlFor="professional" error={state.fieldErrors?.professional}>
                <Input
                  id="professional"
                  name="professional"
                  placeholder="Medicina deportiva, pediatría, fisioterapia…"
                  defaultValue={guidance?.professional ?? ''}
                />
              </Field>
            </div>

            <Field label="Actividad permitida" htmlFor="allowed">
              <Textarea id="allowed" name="allowed" rows={2} defaultValue={guidance?.allowed ?? ''} />
            </Field>
            <Field label="Ejercicios permitidos y límites" htmlFor="limits">
              <Textarea id="limits" name="limits" rows={2} defaultValue={guidance?.limits ?? ''} />
            </Field>
            <Field label="Temporalmente no permitido" htmlFor="notAllowed">
              <Textarea id="notAllowed" name="notAllowed" rows={2} defaultValue={guidance?.not_allowed ?? ''} />
            </Field>
            <Field label="Fecha de revisión" htmlFor="reviewOn">
              <Input id="reviewOn" name="reviewOn" type="date" defaultValue={guidance?.review_on ?? ''} />
            </Field>

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium uppercase tracking-wider text-ink-400">
                Desbloquea en la aplicación
              </legend>
              {PERMISOS.map((permiso) => (
                <label key={permiso.name} className="flex items-center gap-2.5 text-sm text-ink-200">
                  <input
                    type="checkbox"
                    name={permiso.name}
                    checked={permisos[permiso.name]}
                    onChange={(event) =>
                      setPermisos((previo) => ({ ...previo, [permiso.name]: event.target.checked }))
                    }
                    className="h-4 w-4 rounded border-ink-700 bg-ink-900 accent-volt-500"
                  />
                  {permiso.label}
                </label>
              ))}
            </fieldset>
            <p className="text-xs text-ink-500">
              Marca sólo lo que el profesional haya autorizado. Lo que quede sin marcar no se podrá asignar.
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-400">
            Con la valoración pendiente no se pueden asignar entrenamientos con esfuerzos máximos, fuerza con carga,
            pliometría ni tests.
          </p>
        )}

        {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}

        <SubmitButton>Guardar pauta</SubmitButton>
      </form>
    </Card>
  );
}
