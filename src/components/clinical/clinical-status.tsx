import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Phone } from 'lucide-react';
import { Card } from '@/components/ui/primitives';
import { formatLongDate } from '@/lib/domain/datetime';
import type { ClinicalGuidanceRow } from '@/types/db';

/**
 * Estado de la valoración, tal y como lo ve el jugador.
 *
 * Sólo refleja lo que un profesional ha dicho. No diagnostica, no autoriza a
 * competir y no sustituye una consulta.
 */
export function ClinicalStatus({ guidance }: { guidance: ClinicalGuidanceRow | null }) {
  const pendiente = !guidance || guidance.state !== 'valorada';

  if (pendiente) {
    return (
      <Card className="border-amber-glow/30 bg-amber-glow/5 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-glow" aria-hidden />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink-50">Valoración pendiente</p>
            <p className="text-sm text-ink-300">
              Mientras no haya una pauta de un profesional, aquí no se programan esfuerzos máximos, fuerza exigente,
              pliometría ni tests. Puedes seguir con movilidad, técnica y trabajo suave que no provoque síntomas.
            </p>
            <p className="text-sm text-ink-400">
              Pide cita de medicina deportiva o con tu médico de familia y cuéntale los síntomas a un adulto
              responsable. Esta aplicación no autoriza a competir ni sustituye esa valoración.
            </p>
            <Link href="/player/salud" className="inline-block text-sm font-medium text-volt-500 hover:underline">
              Ver la ficha para la consulta
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  const permisos = [
    guidance.allows_max_effort ? 'esfuerzos máximos' : null,
    guidance.allows_heavy_strength ? 'fuerza con carga' : null,
    guidance.allows_plyometrics ? 'pliometría' : null,
    guidance.allows_testing ? 'tests' : null,
  ].filter(Boolean) as string[];

  return (
    <Card className="border-success-500/30 bg-success-500/5 p-4">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success-500" aria-hidden />
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink-50">
            Pauta registrada{guidance.assessed_on ? ` · ${formatLongDate(guidance.assessed_on)}` : ''}
          </p>
          {guidance.professional ? <p className="text-sm text-ink-400">{guidance.professional}</p> : null}
          {guidance.allowed ? <p className="text-sm text-ink-300">{guidance.allowed}</p> : null}
          {guidance.limits ? <p className="text-sm text-ink-300">Límites: {guidance.limits}</p> : null}
          {guidance.not_allowed ? (
            <p className="text-sm text-ink-300">No permitido ahora: {guidance.not_allowed}</p>
          ) : null}
          <p className="text-sm text-ink-400">
            {permisos.length > 0
              ? `Desbloqueado: ${permisos.join(', ')}.`
              : 'Sin desbloquear todavía esfuerzos máximos, fuerza con carga, pliometría ni tests.'}
          </p>
          {guidance.review_on ? (
            <p className="text-sm text-ink-500">Revisión: {formatLongDate(guidance.review_on)}</p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

/** Cuándo parar y pedir ayuda. Texto fijo del manual, no depende de la pauta. */
export function StopRules() {
  return (
    <Card className="p-4">
      <p className="text-sm font-semibold text-ink-50">Cuándo detenerse y pedir ayuda</p>
      <ul className="mt-2 space-y-1.5 text-sm text-ink-300">
        <li>Para la actividad si aparece dolor intenso, calambre, debilidad o cambios de sensibilidad.</li>
        <li>
          Pide atención urgente si el dolor intenso persiste, no puedes caminar, hay pérdida de sensibilidad,
          debilidad importante o un pie frío o pálido.
        </li>
      </ul>
      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-danger-500">
        <Phone className="h-4 w-4" aria-hidden />
        Ante una emergencia, llama al 112.
      </p>
    </Card>
  );
}
