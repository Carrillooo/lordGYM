/**
 * Lector de CSV del menú escolar.
 *
 * Lo que entra en un CSV son datos, nunca instrucciones: aquí sólo se leen
 * columnas conocidas y lo demás se ignora. Una fila mal formada se rechaza
 * **con su motivo y su número de línea**, no se arregla por nuestra cuenta ni
 * tumba el resto de la importación.
 *
 * Módulo puro, sin base de datos, para poder probarlo entero.
 */

import type { MenuOrigin } from './menus';

export interface ParsedMenuRow {
  line: number;
  date: string;
  origin: MenuOrigin;
  lunch: string;
  afternoon: string | null;
  note: string | null;
}

export interface RejectedRow {
  line: number;
  reason: string;
  raw: string;
}

export interface ParseResult {
  rows: ParsedMenuRow[];
  rejected: RejectedRow[];
}

/** Cabeceras admitidas, en español y sin tildes, para no pelearse con Excel. */
const COLUMNAS: Record<string, keyof ParsedMenuRow> = {
  fecha: 'date',
  date: 'date',
  origen: 'origin',
  origin: 'origin',
  comida: 'lunch',
  lunch: 'lunch',
  'merienda/cena': 'afternoon',
  'merienda_cena': 'afternoon',
  merienda: 'afternoon',
  cena: 'afternoon',
  nota: 'note',
  notas: 'note',
  note: 'note',
};

/**
 * Cabeceras de un menú servido por platos. Muchos comedores publican «primero»,
 * «segundo» y «postre» en columnas distintas en lugar de una sola «comida», así
 * que se aceptan y se unen en una línea en vez de rechazar el fichero entero.
 */
const PLATOS: Record<string, 'primero' | 'segundo' | 'postre'> = {
  primero: 'primero',
  'primer plato': 'primero',
  'plato 1': 'primero',
  entrante: 'primero',
  segundo: 'segundo',
  'segundo plato': 'segundo',
  'plato 2': 'segundo',
  principal: 'segundo',
  postre: 'postre',
  postres: 'postre',
};

/**
 * Une primero, segundo y postre en una sola comida legible. Si falta alguno no
 * se inventa: simplemente no aparece.
 */
function componerComida(primero: string, segundo: string, postre: string): string {
  const principales = [primero, segundo].filter((plato) => plato !== '').join(', ');
  // Un postre suelto no es la comida del mediodía: antes que inventarla, la fila
  // se rechaza y el usuario ve qué línea le falta por completar.
  if (principales === '') return '';
  return postre === '' ? principales : `${principales}; ${postre}`;
}

/** Una línea CSV, respetando las comillas dobles. */
export function splitCsvLine(line: string): string[] {
  const campos: string[] = [];
  let actual = '';
  let entreComillas = false;
  for (let i = 0; i < line.length; i += 1) {
    const caracter = line[i];
    if (entreComillas) {
      if (caracter === '"') {
        if (line[i + 1] === '"') {
          actual += '"';
          i += 1;
        } else {
          entreComillas = false;
        }
      } else {
        actual += caracter;
      }
    } else if (caracter === '"') {
      entreComillas = true;
    } else if (caracter === ',' || caracter === ';') {
      campos.push(actual);
      actual = '';
    } else {
      actual += caracter;
    }
  }
  campos.push(actual);
  return campos.map((campo) => campo.trim());
}

function normaliza(cabecera: string): string {
  return cabecera
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** `2026-12-15`, `15/12/2026` y `15-12-2026` valen; el resto, no. */
export function parseDate(value: string): string | null {
  const limpio = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) return esFechaReal(limpio) ? limpio : null;
  const partido = limpio.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!partido) return null;
  const [, dia, mes, anio] = partido;
  const clave = `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  return esFechaReal(clave) ? clave : null;
}

function esFechaReal(key: string): boolean {
  const fecha = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === key;
}

function parseOrigin(value: string): MenuOrigin | null {
  const limpio = normaliza(value);
  if (limpio === '' || limpio === 'comedor' || limpio === 'colegio' || limpio === 'centro') return 'comedor';
  if (limpio === 'propuesta' || limpio === 'casa') return 'propuesta';
  return null;
}

/**
 * Lee un CSV de menú. No lanza: devuelve lo aceptado y lo rechazado.
 *
 * Si la misma fecha aparece dos veces, gana la última y la anterior se rechaza:
 * así el usuario ve que su fichero traía un duplicado en lugar de perderlo en
 * silencio.
 */
export function parseMenuCsv(text: string): ParseResult {
  const lineas = text.replace(/^﻿/, '').split(/\r?\n/);
  const rows: ParsedMenuRow[] = [];
  const rejected: RejectedRow[] = [];

  const indiceCabecera = lineas.findIndex((linea) => linea.trim() !== '');
  if (indiceCabecera === -1) return { rows, rejected };

  const crudas = splitCsvLine(lineas[indiceCabecera]).map((cabecera) => normaliza(cabecera));
  const cabeceras = crudas.map((cabecera) => COLUMNAS[cabecera] ?? null);
  const platos = crudas.map((cabecera) => PLATOS[cabecera] ?? null);
  const porPlatos = platos.includes('primero') || platos.includes('segundo');
  if (!cabeceras.includes('date') || !(cabeceras.includes('lunch') || porPlatos)) {
    return {
      rows,
      rejected: [
        {
          line: indiceCabecera + 1,
          reason: 'La cabecera debe incluir «fecha» y, o bien «comida», o bien «primero» y «segundo».',
          raw: lineas[indiceCabecera],
        },
      ],
    };
  }

  const porFecha = new Map<string, number>();

  for (let i = indiceCabecera + 1; i < lineas.length; i += 1) {
    const raw = lineas[i];
    if (raw.trim() === '') continue;
    const line = i + 1;
    const campos = splitCsvLine(raw);

    const valor = (campo: keyof ParsedMenuRow): string => {
      const indice = cabeceras.indexOf(campo);
      return indice === -1 ? '' : (campos[indice] ?? '');
    };

    const date = parseDate(valor('date'));
    if (date === null) {
      rejected.push({ line, reason: `Fecha no válida: «${valor('date')}».`, raw });
      continue;
    }
    const plato = (cual: 'primero' | 'segundo' | 'postre'): string => {
      const indice = platos.indexOf(cual);
      return indice === -1 ? '' : (campos[indice] ?? '');
    };

    const directa = valor('lunch');
    const lunch = directa !== '' ? directa : componerComida(plato('primero'), plato('segundo'), plato('postre'));
    if (lunch === '') {
      rejected.push({
        line,
        reason: porPlatos ? 'Falta el primero y el segundo.' : 'Falta la comida.',
        raw,
      });
      continue;
    }
    const origin = parseOrigin(valor('origin'));
    if (origin === null) {
      rejected.push({ line, reason: `Origen no reconocido: «${valor('origin')}». Usa «comedor» o «propuesta».`, raw });
      continue;
    }

    const anterior = porFecha.get(date);
    if (anterior !== undefined) {
      const indice = rows.findIndex((row) => row.date === date);
      if (indice !== -1) {
        rejected.push({
          line: anterior,
          reason: `Fecha repetida: se queda la de la línea ${line}.`,
          raw: lineas[anterior - 1],
        });
        rows.splice(indice, 1);
      }
    }
    porFecha.set(date, line);

    const afternoon = valor('afternoon');
    const note = valor('note');
    rows.push({
      line,
      date,
      origin,
      lunch,
      afternoon: afternoon === '' ? null : afternoon,
      note: note === '' ? null : note,
    });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));
  rejected.sort((a, b) => a.line - b.line);
  return { rows, rejected };
}
