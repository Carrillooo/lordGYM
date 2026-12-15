import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findOverlaps, guessKind, matchDayNotes } from '@/lib/calendar/classify';
import { parseCalendarCsv } from '@/lib/calendar/csv';

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-calendario-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

describe('clasificar y avisar', () => {
  it('propone un tipo y ante la duda dice «otro»', () => {
    expect(guessKind('Partido contra el Vic')).toBe('partido');
    expect(guessKind('Entrenamiento', 'Pabellón de Centelles')).toBe('entrenamiento');
    expect(guessKind('Examen de mates')).toBe('colegio');
    expect(guessKind('Cumpleaños de Marc')).toBe('otro');
  });

  it('las marcas MD sólo cuelgan de partidos confirmados', () => {
    // Un partido propuesto no genera víspera: todavía no es un día de partido.
    expect(matchDayNotes([{ date: '2027-01-10', state: 'propuesto', cancelled: false }])).toEqual([]);
    // Uno cancelado tampoco.
    expect(matchDayNotes([{ date: '2027-01-10', state: 'confirmado', cancelled: true }])).toEqual([]);

    const notas = matchDayNotes([{ date: '2027-01-10', state: 'confirmado', cancelled: false }]);
    expect(notas.map((nota) => [nota.date, nota.offset])).toEqual([
      ['2027-01-09', -1],
      ['2027-01-10', 0],
      ['2027-01-11', 1],
    ]);

    // Con dos partidos seguidos, el día de partido manda sobre la víspera.
    const seguidos = matchDayNotes([
      { date: '2027-01-10', state: 'confirmado', cancelled: false },
      { date: '2027-01-11', state: 'confirmado', cancelled: false },
    ]);
    expect(seguidos.find((nota) => nota.date === '2027-01-11')?.offset).toBe(0);
  });

  it('detecta los solapes y no cuenta cancelados ni días enteros', () => {
    const evento = (id: string, inicio: string, fin: string | null, extra = {}) => ({
      id,
      starts_at: inicio,
      ends_at: fin,
      all_day: false,
      cancelled: false,
      ...extra,
    });

    expect(
      findOverlaps([
        evento('a', '2027-01-10T11:00:00.000Z', '2027-01-10T12:30:00.000Z'),
        evento('b', '2027-01-10T12:00:00.000Z', '2027-01-10T13:00:00.000Z'),
        evento('c', '2027-01-10T13:00:00.000Z', '2027-01-10T14:00:00.000Z'),
      ]),
    ).toEqual([{ a: 'a', b: 'b' }]);

    // Uno cancelado ya no se pisa con nadie.
    expect(
      findOverlaps([
        evento('a', '2027-01-10T11:00:00.000Z', '2027-01-10T12:30:00.000Z', { cancelled: true }),
        evento('b', '2027-01-10T12:00:00.000Z', '2027-01-10T13:00:00.000Z'),
      ]),
    ).toEqual([]);
  });
});

describe('CSV de calendario', () => {
  it('lee horas en Madrid y rechaza lo que no entiende', () => {
    const { events, rejected } = parseCalendarCsv(
      [
        'fecha,hora,fin,titulo,lugar,tipo',
        '2027-01-10,12:00,13:30,Partido contra el Vic,Vic,partido',
        '2027-07-10,12:00,,Partido de verano,,partido',
        '2027-01-12,,,Fiesta mayor,,',
        '2027-01-13,25:00,,Hora imposible,,',
        '2027-01-14,10:00,,Tipo raro,,marciano',
      ].join('\n'),
    );

    expect(events).toHaveLength(3);
    // Invierno: +1. Verano: +2.
    expect(events[0].startsAt).toBe('2027-01-10T11:00:00.000Z');
    expect(events[0].endsAt).toBe('2027-01-10T12:30:00.000Z');
    expect(events[2].startsAt).toBe('2027-07-10T10:00:00.000Z');
    // Sin hora, día entero.
    expect(events[1].allDay).toBe(true);

    expect(rejected.map((fila) => fila.reason)).toEqual([
      expect.stringMatching(/hora no válida/i),
      expect.stringMatching(/tipo no reconocido/i),
    ]);
  });
});

describe('importar el calendario', () => {
  it('es idempotente, respeta lo completado y marca las cancelaciones', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { importEvents, eventsBetween, hasAnyEvent, setEventState } = await import(
      '@/lib/services/calendar-events'
    );
    const { parseIcs } = await import('@/lib/calendar/ics');

    const cuenta = await registerUser({
      email: 'calendario@test.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [athlete] = await db().select('athletes', { user_id: cuenta.user.id });

    // Antes de importar nada, no hay datos. Eso no es «cero eventos».
    expect(await hasAnyEvent(athlete.id)).toBe(false);

    const ics = (estado = '') =>
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'UID:partido-vic',
        'SUMMARY:Partido contra el Vic',
        'DTSTART;TZID=Europe/Madrid:20270110T120000',
        'DTEND;TZID=Europe/Madrid:20270110T133000',
        estado,
        'END:VEVENT',
        'BEGIN:VEVENT',
        'UID:entreno',
        'SUMMARY:Entrenamiento',
        'DTSTART;TZID=Europe/Madrid:20270111T194500',
        'DTEND;TZID=Europe/Madrid:20270111T210000',
        'END:VEVENT',
        'END:VCALENDAR',
      ]
        .filter((linea) => linea !== '')
        .join('\r\n');

    const primera = parseIcs(ics(), '2027-12-31');
    expect(await importEvents(athlete.id, 'ics', primera.events)).toMatchObject({ created: 2, updated: 0 });
    expect(await hasAnyEvent(athlete.id)).toBe(true);

    // Todo entra como propuesto, y el tipo se adivina.
    const guardados = await eventsBetween(athlete.id, '2027-01-01', '2027-01-31');
    expect(guardados.map((evento) => evento.state)).toEqual(['propuesto', 'propuesto']);
    expect(guardados.find((evento) => evento.external_id === 'partido-vic')?.kind).toBe('partido');

    // Reimportar lo mismo no duplica.
    expect(await importEvents(athlete.id, 'ics', primera.events)).toMatchObject({
      created: 0,
      updated: 0,
      unchanged: 2,
    });

    // Un partido no se confirma con la valoración pendiente.
    const partido = guardados.find((evento) => evento.external_id === 'partido-vic')!;
    await expect(setEventState(athlete.id, partido.id, 'confirmado')).rejects.toThrow(/no autoriza a competir/i);

    // El entrenamiento sí, y una vez completado la reimportación no lo pisa.
    const entreno = guardados.find((evento) => evento.external_id === 'entreno')!;
    await setEventState(athlete.id, entreno.id, 'confirmado');
    await setEventState(athlete.id, entreno.id, 'completado');

    const cambiado = parseIcs(ics().replace('SUMMARY:Entrenamiento', 'SUMMARY:Entrenamiento movido'), '2027-12-31');
    const resumen = await importEvents(athlete.id, 'ics', cambiado.events);
    expect(resumen.preserved).toBe(1);
    const trasReimportar = await eventsBetween(athlete.id, '2027-01-01', '2027-01-31');
    expect(trasReimportar.find((evento) => evento.external_id === 'entreno')?.title).toBe('Entrenamiento');
    expect(trasReimportar.find((evento) => evento.external_id === 'entreno')?.state).toBe('completado');

    // Una cancelación marca la fila; no la borra ni deja un hueco.
    const cancelado = parseIcs(ics('STATUS:CANCELLED'), '2027-12-31');
    expect(await importEvents(athlete.id, 'ics', cancelado.events)).toMatchObject({ cancelled: 1 });
    const final = await eventsBetween(athlete.id, '2027-01-01', '2027-01-31');
    expect(final).toHaveLength(2);
    expect(final.find((evento) => evento.external_id === 'partido-vic')?.cancelled).toBe(true);

    // El calendario de un jugador no se ve desde otra cuenta.
    const otra = await registerUser({
      email: 'otro-cal@test.local',
      password: 'contrasena-larga',
      firstName: 'Otro',
      lastName: 'Jugador',
      role: 'athlete',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [otroAthlete] = await db().select('athletes', { user_id: otra.user.id });
    expect(await eventsBetween(otroAthlete.id, '2027-01-01', '2027-12-31')).toEqual([]);
    await expect(setEventState(otroAthlete.id, partido.id, 'omitido')).rejects.toThrow(/no es tuyo/i);
  });
});
