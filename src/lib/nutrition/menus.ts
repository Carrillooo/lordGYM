/**
 * Menú escolar publicado y propuestas domésticas (documento 04 del manual).
 *
 * Regla dura: fuera de las fechas publicadas NO hay menú. No se extrapola a la
 * semana siguiente ni a enero, y no se inventa un plato para rellenar un hueco.
 * Lo que viene del centro (`comedor`) se distingue de lo que es una propuesta
 * de casa (`propuesta`), porque no tienen la misma autoridad.
 *
 * Fuente del comedor: S9 · SEK Catalunya / Catergest, noviembre y diciembre 2026.
 */

export type MenuOrigin = 'comedor' | 'propuesta';

export interface DayMenu {
  /** `YYYY-MM-DD` en Europe/Madrid. */
  date: string;
  origin: MenuOrigin;
  /** Comida del mediodía (14:20 en el colegio). */
  lunch: string;
  /** Merienda y cena, como propuesta de casa. */
  afternoon: string;
  /** Avisos propios de ese día, por ejemplo una asistencia por confirmar. */
  note: string | null;
}

/** Identificador de la fuente del comedor, para citarla en pantalla. */
export const MENU_SOURCE_ID = 'S9';

/** Primer y último día con menú publicado. Fuera de aquí, no hay dato. */
export const MENU_FROM = '2026-12-15';
export const MENU_TO = '2026-12-21';

export const MENUS: DayMenu[] = [
  {
    date: '2026-12-15',
    origin: 'comedor',
    lunch: 'Arroz con tomate, merluza y ensalada; fruta y pan.',
    afternoon: 'Yogur y fruta / pollo con patatas y verduras.',
    note: null,
  },
  {
    date: '2026-12-16',
    origin: 'comedor',
    lunch: 'Crema de guisantes, tallarines boloñesa; yogur y pan.',
    afternoon: 'Fajita de jamón y queso + fruta / pescado, arroz y verdura tolerada.',
    note: null,
  },
  {
    date: '2026-12-17',
    origin: 'comedor',
    lunch: 'Alubias y tortilla de patata con tomate; fruta y pan.',
    afternoon: 'Bocadillo y yogur / pasta con pollo y tomate.',
    note: null,
  },
  {
    date: '2026-12-18',
    origin: 'comedor',
    lunch: 'Escudella, pollo y dulces navideños.',
    afternoon: 'Tostadas y yogur / arroz con ternera y verdura.',
    note: 'Comida no visible en horario escolar. Confirma si comes allí.',
  },
  {
    date: '2026-12-19',
    origin: 'propuesta',
    lunch: 'Pasta con pollo y tomate.',
    afternoon: 'Bocadillo y fruta / tortilla, patata y ensalada.',
    note: null,
  },
  {
    date: '2026-12-20',
    origin: 'propuesta',
    lunch: 'Arroz con pescado o pollo y verduras.',
    afternoon: 'Yogur y avena / pollo con boniato.',
    note: null,
  },
  {
    date: '2026-12-21',
    origin: 'comedor',
    lunch: 'Puré de zanahoria, costillas a la miel y patata; fruta y pan.',
    afternoon: 'Bocadillo y fruta / arroz con pollo y verdura.',
    note: 'Confirma asistencia.',
  },
];

/** Menú de un día concreto, o `null` si ese día no hay nada publicado. */
export function menuFor(date: string): DayMenu | null {
  return MENUS.find((menu) => menu.date === date) ?? null;
}

/** Días publicados de la semana que contiene `from`..`to`, en orden. */
export function menusBetween(from: string, to: string): DayMenu[] {
  return MENUS.filter((menu) => menu.date >= from && menu.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export function hasMenuData(date: string): boolean {
  return date >= MENU_FROM && date <= MENU_TO;
}
