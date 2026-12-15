/**
 * Lector de ICS (iCalendar).
 *
 * Un calendario es un dato, nunca una instrucción: aquí sólo se leen campos
 * conocidos y todo lo demás se ignora.
 *
 * Qué entiende: `VEVENT` con `UID`, `SUMMARY`, `LOCATION`, `DTSTART` y `DTEND`
 * con `TZID`, en UTC o como día suelto, `STATUS:CANCELLED`, y `RRULE` con
 * `FREQ` diario, semanal o mensual, más `INTERVAL`, `COUNT`, `UNTIL` y `BYDAY`.
 *
 * Qué NO entiende, y por eso lo **rechaza diciéndolo** en lugar de importar
 * fechas equivocadas: `RRULE` con `BYSETPOS`, `BYMONTHDAY` y demás, y
 * `FREQ=YEARLY`. Una regla que no se sabe expandir bien es peor que ninguna.
 *
 * Módulo puro: sin base de datos ni red.
 */

import { addDays, toDateKey, zonedToUtc } from '@/lib/domain/datetime';

export interface ParsedEvent {
  /** `UID`, con sufijo de fecha cuando la regla se repite. */
  externalId: string;
  title: string;
  location: string | null;
  /** Instante UTC. */
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  /** Día natural en Europe/Madrid. */
  date: string;
  cancelled: boolean;
}

export interface RejectedEvent {
  reference: string;
  reason: string;
}

export interface IcsResult {
  events: ParsedEvent[];
  rejected: RejectedEvent[];
}

/** Tope de apariciones por regla, para que un `RRULE` sin fin no se desboque. */
const MAX_OCCURRENCES = 400;

interface Property {
  name: string;
  params: Record<string, string>;
  value: string;
}

/** Deshace el plegado de líneas del formato: una continuación empieza por espacio o tabulador. */
export function unfold(text: string): string[] {
  const lineas: string[] = [];
  for (const bruta of text.replace(/^﻿/, '').split(/\r?\n/)) {
    if ((bruta.startsWith(' ') || bruta.startsWith('\t')) && lineas.length > 0) {
      lineas[lineas.length - 1] += bruta.slice(1);
    } else {
      lineas.push(bruta);
    }
  }
  return lineas;
}

export function parseProperty(line: string): Property | null {
  const separador = indiceDeDosPuntos(line);
  if (separador === -1) return null;
  const izquierda = line.slice(0, separador);
  const value = desescapar(line.slice(separador + 1));
  const [name, ...trozos] = izquierda.split(';');
  const params: Record<string, string> = {};
  for (const trozo of trozos) {
    const igual = trozo.indexOf('=');
    if (igual === -1) continue;
    params[trozo.slice(0, igual).toUpperCase()] = trozo.slice(igual + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value };
}

/** Los dos puntos que separan nombre de valor: los de dentro de comillas no cuentan. */
function indiceDeDosPuntos(line: string): number {
  let entreComillas = false;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === '"') entreComillas = !entreComillas;
    else if (line[i] === ':' && !entreComillas) return i;
  }
  return -1;
}

function desescapar(value: string): string {
  return value.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\;/g, ';').replace(/\\\\/g, '\\');
}

interface Moment {
  /** Día natural en la zona del propio evento. */
  dateKey: string;
  /** `HH:MM`, o `null` si es un día suelto. */
  time: string | null;
  tzid: string | null;
  utc: boolean;
}

/** `20261215T194500`, `20261215T184500Z` o `20261215`. */
export function parseMoment(property: Property): Moment | null {
  const bruto = property.value.trim();
  const diaSuelto = property.params.VALUE === 'DATE' || /^\d{8}$/.test(bruto);
  if (diaSuelto) {
    const dia = bruto.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (!dia) return null;
    return { dateKey: `${dia[1]}-${dia[2]}-${dia[3]}`, time: null, tzid: null, utc: false };
  }
  const conHora = bruto.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!conHora) return null;
  return {
    dateKey: `${conHora[1]}-${conHora[2]}-${conHora[3]}`,
    time: `${conHora[4]}:${conHora[5]}`,
    tzid: property.params.TZID ?? null,
    utc: conHora[7] === 'Z',
  };
}

/** Pasa un momento del ICS a un instante UTC. */
function toInstant(moment: Moment, dateKey = moment.dateKey): string {
  if (moment.time === null) return zonedToUtc(dateKey, '00:00');
  if (moment.utc) return new Date(`${dateKey}T${moment.time}:00Z`).toISOString();
  return zonedToUtc(dateKey, moment.time, moment.tzid ?? undefined);
}

const DIAS_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

interface Rrule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  interval: number;
  count: number | null;
  until: string | null;
  byday: string[];
}

export function parseRrule(value: string): Rrule | { error: string } {
  const partes: Record<string, string> = {};
  for (const trozo of value.split(';')) {
    const igual = trozo.indexOf('=');
    if (igual === -1) continue;
    partes[trozo.slice(0, igual).toUpperCase()] = trozo.slice(igual + 1).toUpperCase();
  }

  const freq = partes.FREQ;
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY') {
    return { error: `Repetición no admitida: FREQ=${freq ?? 'sin indicar'}.` };
  }
  for (const noAdmitida of ['BYSETPOS', 'BYMONTHDAY', 'BYYEARDAY', 'BYWEEKNO', 'BYMONTH']) {
    if (partes[noAdmitida]) return { error: `Repetición no admitida: lleva ${noAdmitida}.` };
  }

  const byday = (partes.BYDAY ?? '')
    .split(',')
    .map((dia) => dia.trim())
    .filter((dia) => dia !== '');
  if (byday.some((dia) => !DIAS_ICS.includes(dia))) {
    return { error: 'Repetición no admitida: BYDAY con posición (por ejemplo 2MO).' };
  }

  let until: string | null = null;
  if (partes.UNTIL) {
    const dia = partes.UNTIL.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!dia) return { error: `UNTIL no válido: ${partes.UNTIL}.` };
    until = `${dia[1]}-${dia[2]}-${dia[3]}`;
  }

  const interval = partes.INTERVAL ? Number(partes.INTERVAL) : 1;
  if (!Number.isInteger(interval) || interval < 1) return { error: `INTERVAL no válido: ${partes.INTERVAL}.` };

  const count = partes.COUNT ? Number(partes.COUNT) : null;
  if (count !== null && (!Number.isInteger(count) || count < 1)) {
    return { error: `COUNT no válido: ${partes.COUNT}.` };
  }

  return { freq, interval, count, until, byday };
}

/** Días naturales en que ocurre la regla, dentro de la ventana pedida. */
export function expandRrule(startKey: string, rule: Rrule, windowEnd: string): string[] {
  const dias: string[] = [];
  const tope = rule.until !== null && rule.until < windowEnd ? rule.until : windowEnd;
  const maximo = rule.count ?? MAX_OCCURRENCES;

  if (rule.freq === 'MONTHLY') {
    const [anio, mes, dia] = startKey.split('-').map(Number);
    for (let i = 0; dias.length < maximo && i < MAX_OCCURRENCES; i += 1) {
      const fecha = new Date(Date.UTC(anio, mes - 1 + i * rule.interval, dia, 12));
      // Un 31 que no existe en ese mes se salta, en vez de correrse al día 1.
      if (fecha.getUTCDate() !== dia) continue;
      const clave = fecha.toISOString().slice(0, 10);
      if (clave > tope) break;
      if (clave >= startKey) dias.push(clave);
    }
    return dias;
  }

  const paso = rule.freq === 'DAILY' ? rule.interval : 1;
  const semanaInicio = lunesDe(startKey);
  let clave = startKey;
  let guardia = 0;

  while (clave <= tope && dias.length < maximo && guardia < MAX_OCCURRENCES * 7) {
    guardia += 1;
    let vale = true;
    if (rule.freq === 'WEEKLY') {
      const semanas = Math.round((Date.parse(`${lunesDe(clave)}T12:00:00Z`) - Date.parse(`${semanaInicio}T12:00:00Z`)) / (7 * 86400000));
      vale = semanas % rule.interval === 0;
      if (vale && rule.byday.length > 0) vale = rule.byday.includes(DIAS_ICS[new Date(`${clave}T12:00:00Z`).getUTCDay()]);
    }
    if (vale) dias.push(clave);
    clave = addDays(clave, rule.freq === 'WEEKLY' ? 1 : paso);
  }

  return dias;
}

function lunesDe(key: string): string {
  const dia = new Date(`${key}T12:00:00Z`).getUTCDay();
  return addDays(key, dia === 0 ? -6 : 1 - dia);
}

/**
 * Lee un ICS entero.
 *
 * `windowEnd` acota hasta dónde se expanden las repeticiones; sin él, un
 * calendario anual sin fin llenaría la base de datos.
 */
export function parseIcs(text: string, windowEnd: string): IcsResult {
  const events: ParsedEvent[] = [];
  const rejected: RejectedEvent[] = [];
  const lineas = unfold(text);

  let dentro = false;
  let props: Property[] = [];

  for (const linea of lineas) {
    const limpia = linea.trim();
    if (limpia.toUpperCase() === 'BEGIN:VEVENT') {
      dentro = true;
      props = [];
      continue;
    }
    if (limpia.toUpperCase() === 'END:VEVENT') {
      dentro = false;
      const resultado = construir(props, windowEnd);
      if ('error' in resultado) rejected.push(resultado.error);
      else events.push(...resultado.events);
      continue;
    }
    if (!dentro) continue;
    const propiedad = parseProperty(limpia);
    if (propiedad) props.push(propiedad);
  }

  events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { events, rejected };
}

function construir(
  props: Property[],
  windowEnd: string,
): { events: ParsedEvent[] } | { error: RejectedEvent } {
  const buscar = (name: string) => props.find((prop) => prop.name === name);

  const uid = buscar('UID')?.value.trim();
  const summary = buscar('SUMMARY')?.value.trim();
  const referencia = summary || uid || 'evento sin nombre';

  const dtstart = buscar('DTSTART');
  if (!dtstart) return { error: { reference: referencia, reason: 'El evento no trae DTSTART.' } };
  const inicio = parseMoment(dtstart);
  if (!inicio) return { error: { reference: referencia, reason: `DTSTART no válido: «${dtstart.value}».` } };
  if (!uid) return { error: { reference: referencia, reason: 'El evento no trae UID.' } };

  const dtend = buscar('DTEND');
  const fin = dtend ? parseMoment(dtend) : null;
  if (dtend && !fin) return { error: { reference: referencia, reason: `DTEND no válido: «${dtend.value}».` } };

  const cancelled =
    (buscar('STATUS')?.value ?? '').toUpperCase() === 'CANCELLED' ||
    (buscar('METHOD')?.value ?? '').toUpperCase() === 'CANCEL';

  const title = summary || 'Sin título';
  const location = buscar('LOCATION')?.value.trim() || null;
  const allDay = inicio.time === null;

  // Duración del primer evento, para repetirla en cada aparición.
  const duracionMs =
    fin === null ? null : Date.parse(toInstant(fin)) - Date.parse(toInstant(inicio));

  const rrule = buscar('RRULE');
  let dias = [inicio.dateKey];
  if (rrule) {
    const regla = parseRrule(rrule.value);
    if ('error' in regla) return { error: { reference: referencia, reason: regla.error } };
    dias = expandRrule(inicio.dateKey, regla, windowEnd);
  }

  const events: ParsedEvent[] = dias.map((dia, indice) => {
    const startsAt = toInstant(inicio, dia);
    return {
      externalId: dias.length > 1 || indice > 0 ? `${uid}@${dia}` : uid,
      title,
      location,
      startsAt,
      endsAt: duracionMs === null ? null : new Date(Date.parse(startsAt) + duracionMs).toISOString(),
      allDay,
      date: toDateKey(new Date(startsAt)),
      cancelled,
    };
  });

  return { events };
}
