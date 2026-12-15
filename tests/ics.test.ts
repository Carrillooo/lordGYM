import { describe, expect, it } from 'vitest';
import { expandRrule, parseIcs, parseMoment, parseProperty, parseRrule, unfold } from '@/lib/calendar/ics';

const ics = (cuerpo: string) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...cuerpo.trim().split('\n'), 'END:VCALENDAR'].join('\r\n');

describe('formato ICS', () => {
  it('deshace el plegado de líneas y lee los parámetros', () => {
    expect(unfold('SUMMARY:Partido\r\n  contra el Vic')).toEqual(['SUMMARY:Partido contra el Vic']);

    const prop = parseProperty('DTSTART;TZID=Europe/Madrid:20261218T194500');
    expect(prop).toEqual({
      name: 'DTSTART',
      params: { TZID: 'Europe/Madrid' },
      value: '20261218T194500',
    });

    // Los dos puntos dentro de comillas no separan.
    expect(parseProperty('X-A;CN="a:b":valor')?.value).toBe('valor');
    // Las comas escapadas se recuperan.
    expect(parseProperty('SUMMARY:Vic\\, fuera')?.value).toBe('Vic, fuera');
  });

  it('entiende las tres formas de fecha', () => {
    expect(parseMoment({ name: 'DTSTART', params: {}, value: '20261215' })).toEqual({
      dateKey: '2026-12-15',
      time: null,
      tzid: null,
      utc: false,
    });
    expect(parseMoment({ name: 'DTSTART', params: { TZID: 'Europe/Madrid' }, value: '20261215T194500' })).toEqual({
      dateKey: '2026-12-15',
      time: '19:45',
      tzid: 'Europe/Madrid',
      utc: false,
    });
    expect(parseMoment({ name: 'DTSTART', params: {}, value: '20261215T184500Z' })?.utc).toBe(true);
    expect(parseMoment({ name: 'DTSTART', params: {}, value: 'mañana' })).toBeNull();
  });
});

describe('repeticiones', () => {
  it('rechaza lo que no sabe expandir en vez de inventarse fechas', () => {
    expect(parseRrule('FREQ=YEARLY')).toEqual({ error: expect.stringMatching(/FREQ=YEARLY/) });
    expect(parseRrule('FREQ=MONTHLY;BYSETPOS=2;BYDAY=MO')).toEqual({
      error: expect.stringMatching(/BYSETPOS/),
    });
    expect(parseRrule('FREQ=WEEKLY;BYDAY=2MO')).toEqual({ error: expect.stringMatching(/posición/i) });
    expect(parseRrule('FREQ=WEEKLY;INTERVAL=0')).toEqual({ error: expect.stringMatching(/INTERVAL/) });
  });

  it('expande lunes, miércoles y viernes', () => {
    const regla = parseRrule('FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect('error' in regla).toBe(false);
    if ('error' in regla) return;
    // El 14 de diciembre de 2026 es lunes.
    expect(expandRrule('2026-12-14', regla, '2026-12-27')).toEqual([
      '2026-12-14',
      '2026-12-16',
      '2026-12-18',
      '2026-12-21',
      '2026-12-23',
      '2026-12-25',
    ]);
  });

  it('respeta COUNT, UNTIL e INTERVAL', () => {
    const conCount = parseRrule('FREQ=WEEKLY;BYDAY=MO;COUNT=3');
    if ('error' in conCount) throw new Error(conCount.error);
    expect(expandRrule('2026-12-14', conCount, '2027-06-30')).toEqual([
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);

    const conUntil = parseRrule('FREQ=DAILY;UNTIL=20261217T000000Z');
    if ('error' in conUntil) throw new Error(conUntil.error);
    expect(expandRrule('2026-12-15', conUntil, '2027-06-30')).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
    ]);

    const cadaDos = parseRrule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO');
    if ('error' in cadaDos) throw new Error(cadaDos.error);
    expect(expandRrule('2026-12-14', cadaDos, '2027-01-26')).toEqual([
      '2026-12-14',
      '2026-12-28',
      '2027-01-11',
      '2027-01-25',
    ]);
  });

  it('en mensual se salta el día que ese mes no existe', () => {
    const regla = parseRrule('FREQ=MONTHLY');
    if ('error' in regla) throw new Error(regla.error);
    // El 31 de enero se repite, pero febrero no tiene 31: se salta, no se corre al 1 de marzo.
    expect(expandRrule('2027-01-31', regla, '2027-05-31')).toEqual([
      '2027-01-31',
      '2027-03-31',
      '2027-05-31',
    ]);
  });
});

describe('leer un calendario entero', () => {
  it('mantiene la hora de reloj a los dos lados del cambio de hora', () => {
    const { events, rejected } = parseIcs(
      ics(`
BEGIN:VEVENT
UID:entreno-lmx@centelles
SUMMARY:Entrenamiento
LOCATION:Pabellón de Centelles
DTSTART;TZID=Europe/Madrid:20270322T194500
DTEND;TZID=Europe/Madrid:20270322T210000
RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270412T000000Z
END:VEVENT
`),
      '2027-06-30',
    );

    expect(rejected).toEqual([]);
    expect(events).toHaveLength(4);
    // 22 y 29 de marzo: el cambio de hora cae el 28.
    expect(events[0].startsAt).toBe('2027-03-22T18:45:00.000Z');
    expect(events[1].startsAt).toBe('2027-03-29T17:45:00.000Z');
    // Las 19:45 de reloj siguen siendo las 19:45 en Madrid.
    expect(events.map((evento) => evento.date)).toEqual([
      '2027-03-22',
      '2027-03-29',
      '2027-04-05',
      '2027-04-12',
    ]);
    // Cada aparición tiene su propia clave estable.
    expect(events[0].externalId).toBe('entreno-lmx@centelles@2027-03-22');
    expect(events[0].endsAt).toBe('2027-03-22T20:00:00.000Z');
    expect(events[0].location).toBe('Pabellón de Centelles');
  });

  it('marca las cancelaciones y lee días sueltos', () => {
    const { events } = parseIcs(
      ics(`
BEGIN:VEVENT
UID:partido-vic
SUMMARY:Partido contra el Vic
DTSTART;TZID=Europe/Madrid:20270110T120000
STATUS:CANCELLED
END:VEVENT
BEGIN:VEVENT
UID:festivo
SUMMARY:Sin clase
DTSTART;VALUE=DATE:20270106
END:VEVENT
`),
      '2027-06-30',
    );

    expect(events).toHaveLength(2);
    const festivo = events.find((evento) => evento.externalId === 'festivo');
    expect(festivo?.allDay).toBe(true);
    expect(festivo?.date).toBe('2027-01-06');
    const partido = events.find((evento) => evento.externalId === 'partido-vic');
    // Cancelado, pero sigue existiendo: una cancelación no es un hueco.
    expect(partido?.cancelled).toBe(true);
  });

  it('rechaza los eventos incompletos diciendo por qué, sin tirar el resto', () => {
    const { events, rejected } = parseIcs(
      ics(`
BEGIN:VEVENT
SUMMARY:Sin identificador
DTSTART;TZID=Europe/Madrid:20270110T120000
END:VEVENT
BEGIN:VEVENT
UID:sin-fecha
SUMMARY:Sin fecha
END:VEVENT
BEGIN:VEVENT
UID:anual
SUMMARY:Cumpleaños
DTSTART;VALUE=DATE:20270310
RRULE:FREQ=YEARLY
END:VEVENT
BEGIN:VEVENT
UID:bueno
SUMMARY:Partido
DTSTART;TZID=Europe/Madrid:20270117T120000
END:VEVENT
`),
      '2027-06-30',
    );

    expect(events.map((evento) => evento.externalId)).toEqual(['bueno']);
    expect(rejected).toHaveLength(3);
    expect(rejected[0].reason).toMatch(/UID/);
    expect(rejected[1].reason).toMatch(/DTSTART/);
    expect(rejected[2].reason).toMatch(/FREQ=YEARLY/);
  });
});
