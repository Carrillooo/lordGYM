import { ExternalLink } from 'lucide-react';
import { requireAthlete } from '@/lib/auth/guards';
import { SOURCES, type SourceKind } from '@/lib/science/sources';
import { Badge, Card, CardHeader, PageHeader, type BadgeTone } from '@/components/ui/primitives';

export const metadata = { title: 'Ciencia' };

const TONE: Record<SourceKind, BadgeTone> = {
  'manual educativo': 'neutral',
  investigación: 'data',
  revisión: 'violet',
  consenso: 'success',
  'guía divulgativa': 'neutral',
  'documento facilitado': 'warning',
};

export default async function PlayerCienciaPage() {
  await requireAthlete();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ciencia"
        description="De dónde sale lo que dice esta aplicación, y hasta dónde llega cada fuente."
      />

      <Card className="p-4">
        <p className="text-sm text-ink-300">
          Cada ficha dice el diseño del estudio, a quién se estudió y qué no se puede concluir de ahí. Nada se
          clasifica como «evidencia A» por el hecho de estar publicado, y los horarios, calentamientos y repartos
          semanales de esta aplicación son orientativos, no dosis clínicas.
        </p>
      </Card>

      <ul className="space-y-3">
        {SOURCES.map((source) => (
          <li key={source.id}>
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="volt">{source.id}</Badge>
                <Badge tone={TONE[source.kind]}>{source.kind}</Badge>
                <span className="text-xs text-ink-500">{source.year}</span>
              </div>
              <h2 className="mt-2 text-base font-semibold leading-snug text-ink-50">{source.title}</h2>
              <p className="mt-1 text-sm text-ink-400">{source.authors}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-500">Población</dt>
                  <dd className="text-ink-300">{source.population}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-500">Límite</dt>
                  <dd className="text-ink-300">{source.limitation}</dd>
                </div>
              </dl>
              {source.locator ? <p className="mt-3 text-xs text-ink-500">{source.locator}</p> : null}
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-volt-500 hover:underline"
                >
                  Abrir la fuente
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>

      <Card className="p-4">
        <CardHeader title="Lo que no está aquí" />
        <p className="text-sm text-ink-300">
          El libro completo no se incluye, por derechos y por tamaño. Ramón Riverola queda como inspiración
          metodológica general: no es autor ni avalista de ningún protocolo de esta aplicación, y no se le atribuye
          ninguna rutina concreta.
        </p>
      </Card>
    </div>
  );
}
