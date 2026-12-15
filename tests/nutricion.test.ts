import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MENUS, MENU_FROM, MENU_TO, hasMenuData, menuFor, menusBetween } from '@/lib/nutrition/menus';
import { SOURCES, sourceById } from '@/lib/science/sources';
import { parseDate, parseMenuCsv, splitCsvLine } from '@/lib/nutrition/csv';

let dataDir: string;

beforeAll(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lordgym-menus-'));
  process.env.LORDGYM_DATA_FILE = path.join(dataDir, 'db.json');
  process.env.LORDGYM_DB_DRIVER = 'local';
});

afterAll(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

describe('menú escolar', () => {
  it('no inventa menú fuera de las fechas publicadas', () => {
    // Dentro del rango sí hay dato.
    expect(menuFor('2026-12-15')?.lunch).toContain('merluza');
    expect(hasMenuData('2026-12-21')).toBe(true);

    // A partir del 22 no hay nada publicado, y no se extrapola a enero.
    expect(menuFor('2026-12-22')).toBeNull();
    expect(menuFor('2027-01-12')).toBeNull();
    expect(hasMenuData('2026-12-22')).toBe(false);
    expect(menusBetween('2026-12-22', '2027-01-31')).toEqual([]);
  });

  it('distingue el menú del centro de una propuesta de casa', () => {
    // El fin de semana no hay comedor: esos días son propuesta.
    expect(menuFor('2026-12-19')?.origin).toBe('propuesta');
    expect(menuFor('2026-12-20')?.origin).toBe('propuesta');
    expect(menuFor('2026-12-15')?.origin).toBe('comedor');

    // El viernes 18 queda marcado como pendiente de confirmar.
    expect(menuFor('2026-12-18')?.note).toMatch(/confirma/i);
  });

  it('cubre todos los días del rango declarado y ninguno más', () => {
    const fechas = MENUS.map((menu) => menu.date).sort();
    expect(fechas[0]).toBe(MENU_FROM);
    expect(fechas[fechas.length - 1]).toBe(MENU_TO);
    expect(new Set(fechas).size).toBe(fechas.length);
    for (const fecha of fechas) expect(hasMenuData(fecha)).toBe(true);
  });
});

describe('fuentes', () => {
  it('cada fuente declara población y límite, y los identificadores no se repiten', () => {
    expect(SOURCES).toHaveLength(10);
    const ids = SOURCES.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const source of SOURCES) {
      expect(source.population.length).toBeGreaterThan(10);
      expect(source.limitation.length).toBeGreaterThan(10);
      if (source.url !== null) expect(source.url).toMatch(/^https:\/\//);
    }
    expect(sourceById('S9')?.authors).toContain('SEK');
    expect(sourceById('S99')).toBeUndefined();
  });

  it('no atribuye ningún protocolo a Ramón Riverola', () => {
    for (const source of SOURCES) {
      expect(`${source.title} ${source.authors}`).not.toMatch(/riverola/i);
    }
  });
});

describe('lectura del CSV', () => {
  it('respeta las comillas y acepta varios formatos de fecha', () => {
    expect(splitCsvLine('a,"b,c",d')).toEqual(['a', 'b,c', 'd']);
    expect(splitCsvLine('a;"dice ""hola""";c')).toEqual(['a', 'dice "hola"', 'c']);

    expect(parseDate('2026-12-22')).toBe('2026-12-22');
    expect(parseDate('22/12/2026')).toBe('2026-12-22');
    expect(parseDate('2/1/2027')).toBe('2027-01-02');
    expect(parseDate('32/12/2026')).toBeNull();
    expect(parseDate('mañana')).toBeNull();
  });

  it('rechaza las filas malas con su motivo y se queda con el resto', () => {
    const csv = [
      'fecha,origen,comida,merienda_cena,nota',
      '2026-12-22,comedor,"Sopa, pollo y fruta",Bocadillo,',
      'no-es-fecha,comedor,Lentejas,,',
      '2026-12-23,comedor,,Yogur,',
      '2026-12-24,marciano,Pavo,,',
      '2026-12-25,propuesta,Canelones,,Comida en familia',
    ].join('\n');

    const { rows, rejected } = parseMenuCsv(csv);
    expect(rows.map((row) => row.date)).toEqual(['2026-12-22', '2026-12-25']);
    expect(rows[0].lunch).toBe('Sopa, pollo y fruta');
    expect(rows[1].note).toBe('Comida en familia');
    expect(rejected.map((row) => row.line)).toEqual([3, 4, 5]);
    expect(rejected[0].reason).toMatch(/fecha no válida/i);
    expect(rejected[1].reason).toMatch(/falta la comida/i);
    expect(rejected[2].reason).toMatch(/origen no reconocido/i);
  });

  it('con una fecha repetida se queda la última y lo dice', () => {
    const csv = ['fecha,comida', '2026-12-22,Primera', '2026-12-22,Segunda'].join('\n');
    const { rows, rejected } = parseMenuCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].lunch).toBe('Segunda');
    expect(rejected[0].reason).toMatch(/repetida/i);
  });

  it('sin las columnas obligatorias no importa nada', () => {
    const { rows, rejected } = parseMenuCsv('dia,plato\n2026-12-22,Sopa');
    expect(rows).toEqual([]);
    expect(rejected[0].reason).toMatch(/fecha.*comida/i);
  });

  it('acepta un menú por platos y los une en una sola comida', () => {
    const csv = [
      'Fecha;Primer plato;Segundo plato;Postre',
      '22/12/2026;Crema de calabaza;Pollo al horno con patata;Fruta de temporada',
      '23/12/2026;Lentejas;;Yogur',
      '24/12/2026;;;Fruta',
    ].join('\n');
    const { rows, rejected } = parseMenuCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].lunch).toBe('Crema de calabaza, Pollo al horno con patata; Fruta de temporada');
    expect(rows[1].lunch).toBe('Lentejas; Yogur');
    // Sin primero ni segundo no hay comida: un postre suelto no es una comida.
    expect(rejected).toHaveLength(1);
    expect(rejected[0].line).toBe(4);
    expect(rejected[0].reason).toMatch(/primero/i);
  });

  it('si hay «comida» y platos, manda «comida»', () => {
    const csv = ['fecha,comida,primero,segundo', '2026-12-22,Lo que puso el colegio,Sopa,Merluza'].join('\n');
    const { rows } = parseMenuCsv(csv);
    expect(rows[0].lunch).toBe('Lo que puso el colegio');
  });
});

describe('importar menús', () => {
  it('es idempotente y no borra lo que el fichero no menciona', async () => {
    const { db } = await import('@/lib/db');
    const { registerUser } = await import('@/lib/services/accounts');
    const { importMenus, menusBetweenFor, ensureManualMenus, menuCoverage } = await import(
      '@/lib/services/school-menus'
    );

    const cuenta = await registerUser({
      email: 'menus@test.local',
      password: 'contrasena-larga',
      firstName: 'Adrián',
      lastName: 'Carrillo',
      role: 'athlete',
      birthDate: '2011-05-02',
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [athlete] = await db().select('athletes', { user_id: cuenta.user.id });

    // El menú del manual entra una vez, por muchas veces que se llame.
    const primera = await ensureManualMenus(athlete.id);
    expect(primera.created).toBe(7);
    expect(await ensureManualMenus(athlete.id)).toEqual({ created: 0, updated: 0, unchanged: 7 });

    const csv = parseMenuCsv(
      ['fecha,origen,comida', '2026-12-22,comedor,Sopa y pollo', '2026-12-23,comedor,Lentejas'].join('\n'),
    );
    expect(await importMenus(athlete.id, 'csv', csv.rows)).toEqual({ created: 2, updated: 0, unchanged: 0 });
    // Reimportar lo mismo no duplica.
    expect(await importMenus(athlete.id, 'csv', csv.rows)).toEqual({ created: 0, updated: 0, unchanged: 2 });

    // Un cambio se actualiza, no se añade.
    const corregido = parseMenuCsv(['fecha,origen,comida', '2026-12-22,comedor,Sopa y merluza'].join('\n'));
    expect(await importMenus(athlete.id, 'csv', corregido.rows)).toEqual({ created: 0, updated: 1, unchanged: 0 });

    // El 23, que el segundo fichero no mencionaba, sigue ahí.
    const dias = await menusBetweenFor(athlete.id, '2026-12-22', '2026-12-23');
    expect(dias.map((dia) => dia.lunch)).toEqual(['Sopa y merluza', 'Lentejas']);

    // La cobertura va del primer día importado al último.
    expect(await menuCoverage(athlete.id)).toEqual({ from: '2026-12-15', to: '2026-12-23' });

    // El menú de un jugador no se ve desde otra cuenta.
    const otra = await registerUser({
      email: 'otro-menus@test.local',
      password: 'contrasena-larga',
      firstName: 'Otro',
      lastName: 'Jugador',
      role: 'athlete',
      birthDate: undefined,
      avatarUrl: undefined,
      coachCode: undefined,
    });
    const [otroAthlete] = await db().select('athletes', { user_id: otra.user.id });
    expect(await menusBetweenFor(otroAthlete.id, '2026-12-01', '2027-01-31')).toEqual([]);
    expect(await menuCoverage(otroAthlete.id)).toBeNull();
  });
});
