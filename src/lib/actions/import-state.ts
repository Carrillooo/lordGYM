/**
 * Estados de las importaciones con vista previa.
 *
 * Viven fuera de los ficheros `'use server'` porque un módulo de acciones de
 * servidor sólo puede exportar funciones async: exportar de ahí un objeto
 * rompe la pantalla entera al cargarla, y la compilación no lo detecta.
 */

import type { ParsedMenuRow, RejectedRow } from '@/lib/nutrition/csv';
import type { ParsedEvent, RejectedEvent } from '@/lib/calendar/ics';
import type { ImportSummary } from '@/lib/services/school-menus';
import type { CalendarImportSummary } from '@/lib/services/calendar-events';
import type { CalendarEventKind } from '@/types/db';

export interface MenuImportState {
  status: 'idle' | 'preview' | 'done' | 'error';
  message?: string;
  /** El CSV leído, para poder confirmar sin volver a subir el fichero. */
  csv?: string;
  rows?: ParsedMenuRow[];
  rejected?: RejectedRow[];
  summary?: ImportSummary;
}

export const idleImportState: MenuImportState = { status: 'idle' };

export interface CalendarImportState {
  status: 'idle' | 'preview' | 'done' | 'error';
  message?: string;
  text?: string;
  format?: 'ics' | 'csv';
  events?: (ParsedEvent & { kind?: CalendarEventKind | null })[];
  rejected?: RejectedEvent[];
  summary?: CalendarImportSummary;
}

export const idleCalendarImportState: CalendarImportState = { status: 'idle' };
