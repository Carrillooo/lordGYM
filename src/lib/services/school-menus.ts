import 'server-only';
import { db } from '@/lib/db';
import { newId } from '@/lib/domain/ids';
import { nowIso } from '@/lib/domain/datetime';
import { MENUS, MENU_SOURCE_ID } from '@/lib/nutrition/menus';
import type { ParsedMenuRow } from '@/lib/nutrition/csv';
import type { SchoolMenuRow } from '@/types/db';

export interface ImportSummary {
  created: number;
  updated: number;
  unchanged: number;
}

/**
 * Guarda filas de menú de forma idempotente.
 *
 * La clave es `(athlete_id, source, external_id)`. Volver a cargar el mismo
 * fichero actualiza lo que cambió y deja igual lo demás: nunca duplica, y
 * nunca borra días que el fichero no mencione.
 */
export async function importMenus(
  athleteId: string,
  source: string,
  rows: readonly ParsedMenuRow[],
): Promise<ImportSummary> {
  const resumen: ImportSummary = { created: 0, updated: 0, unchanged: 0 };
  if (rows.length === 0) return resumen;

  const existentes = await db().select('school_menus', { athlete_id: athleteId, source });
  const porClave = new Map(existentes.map((row) => [row.external_id, row]));

  for (const row of rows) {
    const externalId = row.date;
    const payload = {
      date: row.date,
      origin: row.origin,
      lunch: row.lunch,
      afternoon: row.afternoon,
      note: row.note,
    };
    const existente = porClave.get(externalId);

    if (!existente) {
      await db().insert('school_menus', {
        id: newId(),
        athlete_id: athleteId,
        ...payload,
        source,
        external_id: externalId,
        created_at: nowIso(),
        updated_at: nowIso(),
      });
      resumen.created += 1;
      continue;
    }

    const igual =
      existente.origin === payload.origin &&
      existente.lunch === payload.lunch &&
      existente.afternoon === payload.afternoon &&
      existente.note === payload.note &&
      existente.date === payload.date;

    if (igual) {
      resumen.unchanged += 1;
      continue;
    }

    await db().update('school_menus', existente.id, { ...payload, updated_at: nowIso() });
    resumen.updated += 1;
  }

  return resumen;
}

export async function menusBetweenFor(athleteId: string, from: string, to: string): Promise<SchoolMenuRow[]> {
  const rows = await db().select('school_menus', { athlete_id: athleteId, date: { gte: from, lte: to } });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export async function menuCoverage(athleteId: string): Promise<{ from: string; to: string } | null> {
  const rows = await db().select('school_menus', { athlete_id: athleteId });
  if (rows.length === 0) return null;
  const fechas = rows.map((row) => row.date).sort();
  return { from: fechas[0], to: fechas[fechas.length - 1] };
}

export async function clearSource(athleteId: string, source: string): Promise<number> {
  const rows = await db().select('school_menus', { athlete_id: athleteId, source });
  await Promise.all(rows.map((row) => db().remove('school_menus', row.id)));
  return rows.length;
}

/**
 * Carga el menú publicado del manual (S9) si el jugador no tiene nada suyo.
 *
 * Es idempotente, así que se puede llamar en cada arranque sin miedo: lo que
 * el jugador haya editado por su cuenta vive bajo otra `source` y no se toca.
 */
export async function ensureManualMenus(athleteId: string): Promise<ImportSummary> {
  return importMenus(
    athleteId,
    MENU_SOURCE_ID,
    MENUS.map((menu, index) => ({
      line: index + 1,
      date: menu.date,
      origin: menu.origin,
      lunch: menu.lunch,
      afternoon: menu.afternoon,
      note: menu.note,
    })),
  );
}
