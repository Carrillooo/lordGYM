/**
 * Fuentes de referencia del manual LORD GYM (documento 07).
 *
 * Reglas que esta lista hace cumplir:
 *  - No se inventan citas. Lo que no está aquí, no está.
 *  - Cada ficha dice el diseño del estudio, la población y su limitación. Nada
 *    se clasifica como «evidencia A» por el hecho de estar publicado.
 *  - Ramón Riverola es inspiración metodológica general, no autor ni avalista
 *    de ningún protocolo de esta aplicación.
 *  - El libro completo no se incluye, por derechos y por tamaño.
 */

export type SourceKind =
  | 'manual educativo'
  | 'investigación'
  | 'revisión'
  | 'consenso'
  | 'guía divulgativa'
  | 'documento facilitado';

export interface Source {
  id: string;
  title: string;
  authors: string;
  year: number;
  kind: SourceKind;
  /** A quién se estudió. Importa tanto como el resultado. */
  population: string;
  /** Qué NO se puede concluir de aquí. */
  limitation: string;
  url: string | null;
  /** Páginas, ISBN o referencia interna. */
  locator: string | null;
}

export const SOURCES: Source[] = [
  {
    id: 'S1',
    title: 'Sports, Exercise and Health Science: Course Companion',
    authors: 'Sproule, J. et al. · Oxford University Press',
    year: 2024,
    kind: 'manual educativo',
    population: 'Material docente general, no una muestra de deportistas.',
    limitation: 'Explica conceptos. No mide a nadie ni fija dosis individuales.',
    url: null,
    locator: 'ISBN 9781382042642 · A.3.1 pp. 149–175 (esp. 158); A.3.3 pp. 206–251; A.2.1–2.3 pp. 79–147; B.3.1–3.2 pp. 367–397',
  },
  {
    id: 'S2',
    title: 'Quantification of external load of elite rink hockey players in official matches',
    authors: 'Fernández et al.',
    year: 2020,
    kind: 'investigación',
    population: 'Jugadores de hockey patines de élite, en partido oficial.',
    limitation: 'Élite adulta. Los valores no se trasladan a un juvenil ni fijan su carga.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/32608935/',
    locator: null,
  },
  {
    id: 'S3',
    title: 'Integrating External and Internal Load for Monitoring Fitness and Fatigue Status in Standard Microcycles in Elite Rink Hockey',
    authors: 'Investigación en hockey patines',
    year: 2021,
    kind: 'investigación',
    population: 'Hockey patines de élite, microciclos estándar.',
    limitation: 'Orienta cómo monitorizar, no cuánta carga es segura para una persona concreta.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/34267678/',
    locator: null,
  },
  {
    id: 'S4',
    title: 'An Evidence-Based Review of the Pathophysiology, Treatment, and Prevention of Exercise-Associated Muscle Cramps',
    authors: 'Revisión',
    year: 2022,
    kind: 'revisión',
    population: 'Calambres asociados al ejercicio.',
    limitation:
      'No es una evaluación de calambres en reposo. No identifica la causa de unos síntomas concretos ni sustituye una exploración.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/34185846/',
    locator: null,
  },
  {
    id: 'S5',
    title: 'Recommended Amount of Sleep for Pediatric Populations: AASM consensus',
    authors: 'Paruthi et al.',
    year: 2016,
    kind: 'consenso',
    population: 'Población pediátrica. Para 13–18 años, 8–10 h por noche.',
    limitation: 'Es un rango recomendado, no un diagnóstico ni una medida de rendimiento.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/27250809/',
    locator: null,
  },
  {
    id: 'S6',
    title: 'Optimal Nutrition for Youth Athletes',
    authors: 'ACSM / NYSHSI',
    year: 2020,
    kind: 'guía divulgativa',
    population: 'Deportistas jóvenes, orientación general.',
    limitation: 'Pautas orientativas. No es una dieta prescrita ni cuenta calorías por persona.',
    url: 'https://www.acsm.org/docs/default-source/nyshsi_resources/resources/nyshsi-optimal-nutrition-for-youth-athletes.pdf',
    locator: null,
  },
  {
    id: 'S7',
    title: 'Acute effects of muscle stretching on physical performance, range of motion, and injury incidence: systematic review',
    authors: 'Behm et al.',
    year: 2016,
    kind: 'revisión',
    population: 'Revisión sistemática sobre estiramientos agudos.',
    limitation: 'Efectos agudos sobre rendimiento y rango. No es una pauta de tratamiento del dolor.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/26642915/',
    locator: null,
  },
  {
    id: 'S8',
    title: 'Pain in the bottom of the foot',
    authors: 'NHS',
    year: 2024,
    kind: 'guía divulgativa',
    population: 'Información sanitaria pública general.',
    limitation: 'Orienta sobre cuándo consultar. No diagnostica ni sustituye una exploración.',
    url: 'https://www.nhs.uk/symptoms/foot-pain/pain-in-the-bottom-of-the-foot/',
    locator: null,
  },
  {
    id: 'S9',
    title: 'Servicio de comedor, noviembre y diciembre 2026',
    authors: 'SEK Catalunya / Catergest',
    year: 2026,
    kind: 'documento facilitado',
    population: 'Menú escolar publicado del centro.',
    limitation: 'Sólo cubre las fechas publicadas. Fuera de ellas no hay menú, y no se extrapola.',
    url: null,
    locator: 'PDF facilitado por el usuario, pp. 3–4 y 7–8',
  },
  {
    id: 'S10',
    title: 'Bridging the Gap Between Training and Competition in Elite Rink Hockey: A Pilot Study',
    authors: 'Estudio piloto en hockey patines',
    year: 2024,
    kind: 'investigación',
    population: 'Hockey patines de élite. Estudio piloto, muestra pequeña.',
    limitation: 'Piloto: resultados preliminares, no una referencia para programar a un juvenil.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/39189414/',
    locator: null,
  },
];

export function sourceById(id: string): Source | undefined {
  return SOURCES.find((source) => source.id === id);
}

/** Fuentes citadas por cada sección del manual. */
export const SECTION_SOURCES: Record<string, string[]> = {
  registros: ['S1', 'S3'],
  hockey: ['S1'],
  nutricion: ['S6', 'S9'],
  salud: ['S4', 'S8'],
  sueno: ['S5'],
  calentamiento: ['S7'],
  carga: ['S2', 'S3', 'S10'],
};
