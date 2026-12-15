'use client';

import { useActionState } from 'react';
import { importMenuAction } from '@/lib/actions/menus';
import { idleImportState } from '@/lib/actions/import-state';
import { Alert, Badge, Card, CardHeader } from '@/components/ui/primitives';
import { Field, Input, SubmitButton, Textarea } from '@/components/ui/form';
import { formatLongDate } from '@/lib/domain/datetime';

const EJEMPLO = `fecha,origen,comida,merienda_cena,nota
2026-12-22,comedor,"Sopa, pollo asado y fruta","Bocadillo / arroz con verdura",
2026-12-23,propuesta,"Lentejas","Yogur / tortilla",`;

/**
 * Importación de menú en dos pasos: primero se ve qué entra y qué se rechaza,
 * y sólo después se guarda. Volver a subir el mismo fichero no duplica nada.
 */
export function MenuImport() {
  const [state, action] = useActionState(importMenuAction, idleImportState);

  return (
    <Card className="p-4">
      <CardHeader
        title="Importar menú"
        subtitle="Un CSV con las columnas fecha, origen, comida, merienda_cena y nota. Si tu comedor publica primero, segundo y postre en columnas aparte, también vale."
      />

      <form action={action} className="mt-4 space-y-4">
        <Field label="Fichero CSV" htmlFor="menu-file">
          <Input id="menu-file" name="file" type="file" accept=".csv,text/csv" className="py-2.5" />
        </Field>

        <Field label="O pégalo aquí" htmlFor="menu-csv">
          <Textarea
            id="menu-csv"
            name="csv"
            rows={5}
            placeholder={EJEMPLO}
            defaultValue={state.status === 'preview' ? state.csv : ''}
            className="font-mono text-xs"
          />
        </Field>

        {state.status === 'error' ? <Alert tone="danger">{state.message}</Alert> : null}
        {state.status === 'done' ? <Alert tone="success">{state.message}</Alert> : null}

        {state.rejected && state.rejected.length > 0 ? (
          <div className="rounded-xl border border-amber-glow/30 bg-amber-glow/5 p-3">
            <p className="text-sm font-medium text-amber-glow">
              {state.rejected.length} {state.rejected.length === 1 ? 'fila rechazada' : 'filas rechazadas'}
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-ink-400">
              {state.rejected.slice(0, 12).map((fila) => (
                <li key={`${fila.line}-${fila.reason}`}>
                  Línea {fila.line}: {fila.reason}
                </li>
              ))}
            </ul>
            {state.rejected.length > 12 ? (
              <p className="mt-1 text-xs text-ink-500">Y {state.rejected.length - 12} más.</p>
            ) : null}
          </div>
        ) : null}

        {state.status === 'preview' && state.rows ? (
          <div className="space-y-2">
            <p className="text-sm text-ink-300">{state.message}</p>
            <ul className="divide-y divide-ink-800 rounded-xl border border-ink-800 px-3">
              {state.rows.slice(0, 15).map((fila) => (
                <li key={fila.date} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink-100">{formatLongDate(fila.date)}</span>
                    <Badge tone={fila.origin === 'comedor' ? 'data' : 'neutral'}>
                      {fila.origin === 'comedor' ? 'Comedor' : 'Propuesta'}
                    </Badge>
                  </div>
                  <p className="text-ink-300">{fila.lunch}</p>
                  {fila.afternoon ? <p className="text-ink-500">{fila.afternoon}</p> : null}
                </li>
              ))}
            </ul>
            {state.rows.length > 15 ? (
              <p className="text-xs text-ink-500">Y {state.rows.length - 15} días más.</p>
            ) : null}
            <input type="hidden" name="confirm" value="si" />
            <SubmitButton>Guardar estos días</SubmitButton>
          </div>
        ) : (
          <SubmitButton variant="secondary">Ver qué entraría</SubmitButton>
        )}
      </form>

      <p className="mt-4 text-xs text-ink-500">
        Volver a importar el mismo fichero no duplica nada: actualiza los días que hayan cambiado y deja el resto
        igual. Los días que el fichero no mencione se quedan como están.
      </p>
    </Card>
  );
}
