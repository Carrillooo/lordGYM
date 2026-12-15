/**
 * Lector de CSV de calendario.
 *
 * Columnas: `fecha`, `hora`, `fin`, `titulo`, `lugar`, `tipo`. Sólo `fecha` y
 * `titulo` son obligatorias. Sin hora, el evento es de día entero.
 *
 * Igual que en el menú: una fila mal formada se rechaza con su motivo y su
 * número de línea, y el resto del fichero sigue adelante.
 */

import { parseDate, splitCsvLine } from '@/lib/nutrition/csv';
import { zonedToUtc } from '@/lib/domain/datetime';
import type { ParsedEvent, RejectedEvent } from './ics';
import type { CalendarEventKind } from '@/types/db';

const COLUMNAS: Record<string, string> = {
  fecha: 'date',
  date: 'date',
  hora: 'time',
  inicio: 'time',
  time: 'time',
  fin: 'end',
  end: 'end',
  titulo: 'title',
  title: 'title',
  evento: 'title',
  lugar: 'location',
  location: 'location',
  sitio: 'location',
  tipo: 'kind',
  kind: 'kind',
};

const TIPOS: CalendarEventKind[] = ['partido', 'entrenamiento', 'colegio', 'otro'];

/**
 * Hora de reloj válida. Comprueba el rango, no sólo la forma: `25:00` tiene
 * pinta de hora pero no existe, y dejarla pasar reventaba la importación
 * entera en lugar de rechazar esa fila.
 */
const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;

export interface CsvCalendarResult {
  events: (ParsedEvent & { kind: CalendarEventKind | null })[];
  rejected: RejectedEvent[];
}

function normaliza(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function parseCalendarCsv(text: string): CsvCalendarResult {
  const lineas = text.replace(/^﻿/, '').split(/\r?\n/);
  const events: CsvCalendarResult['events'] = [];
  const rejected: RejectedEvent[] = [];

  const indiceCabecera = lineas.findIndex((linea) => linea.trim() !== '');
  if (indiceCabecera === -1) return { events, rejected };

  const cabeceras = splitCsvLine(lineas[indiceCabecera]).map((cabecera) => COLUMNAS[normaliza(cabecera)] ?? null);
  if (!cabeceras.includes('date') || !cabeceras.includes('title')) {
    return {
      events,
      rejected: [
        {
          reference: `línea ${indiceCabecera + 1}`,
          reason: 'La cabecera debe incluir al menos las columnas «fecha» y «titulo».',
        },
      ],
    };
  }

  for (let i = indiceCabecera + 1; i < lineas.length; i += 1) {
    const bruta = lineas[i];
    if (bruta.trim() === '') continue;
    const line = i + 1;
    const campos = splitCsvLine(bruta);
    const valor = (campo: string): string => {
      const indice = cabeceras.indexOf(campo);
      return indice === -1 ? '' : (campos[indice] ?? '');
    };

    const date = parseDate(valor('date'));
    if (date === null) {
      rejected.push({ reference: `línea ${line}`, reason: `Fecha no válida: «${valor('date')}».` });
      continue;
    }
    const title = valor('title');
    if (title === '') {
      rejected.push({ reference: `línea ${line}`, reason: 'Falta el título.' });
      continue;
    }

    const horaBruta = valor('time');
    const finBruto = valor('end');
    if (horaBruta !== '' && !HORA.test(horaBruta)) {
      rejected.push({ reference: `línea ${line}`, reason: `Hora no válida: «${horaBruta}». Usa HH:MM.` });
      continue;
    }
    if (finBruto !== '' && !HORA.test(finBruto)) {
      rejected.push({ reference: `línea ${line}`, reason: `Hora de fin no válida: «${finBruto}». Usa HH:MM.` });
      continue;
    }

    const tipoBruto = normaliza(valor('kind'));
    const kind = tipoBruto === '' ? null : (TIPOS.find((tipo) => tipo === tipoBruto) ?? null);
    if (tipoBruto !== '' && kind === null) {
      rejected.push({
        reference: `línea ${line}`,
        reason: `Tipo no reconocido: «${valor('kind')}». Usa partido, entrenamiento, colegio u otro.`,
      });
      continue;
    }

    const allDay = horaBruta === '';
    const hora = allDay ? '00:00' : horaBruta.padStart(5, '0');
    const startsAt = zonedToUtc(date, hora);
    const location = valor('location');

    events.push({
      externalId: `${date}#${normaliza(title).replace(/\s+/g, '-').slice(0, 40)}`,
      title,
      location: location === '' ? null : location,
      startsAt,
      endsAt: finBruto === '' ? null : zonedToUtc(date, finBruto.padStart(5, '0')),
      allDay,
      date,
      cancelled: false,
      kind,
    });
  }

  events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { events, rejected };
}
