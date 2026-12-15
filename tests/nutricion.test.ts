import { describe, expect, it } from 'vitest';
import { MENUS, MENU_FROM, MENU_TO, hasMenuData, menuFor, menusBetween } from '@/lib/nutrition/menus';
import { SOURCES, sourceById } from '@/lib/science/sources';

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
