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

  const cabeceras = splitCsvLine(lineas[indiceCabecera]).map((cabecera) => COLUMNAS[normaliza(cabecera)] ?? null);
  if (!cabeceras.includes('date') || !cabeceras.includes('lunch')) {
    return {
      rows,
      rejected: [
        {
          line: indiceCabecera + 1,
          reason: 'La cabecera debe incluir al menos las columnas «fecha» y «comida».',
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
    const lunch = valor('lunch');
    if (lunch === '') {
      rejected.push({ line, reason: 'Falta la comida.', raw });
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
