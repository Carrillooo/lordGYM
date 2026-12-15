import { promises as fs } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Un módulo `'use server'` sólo puede exportar funciones async.
 *
 * Exportar desde ahí un objeto —por ejemplo el estado inicial de un
 * formulario— no rompe ni la compilación ni los tests: revienta al cargar la
 * pantalla, en ejecución, con «A "use server" file can only export async
 * functions». Pasó de verdad con los estados de las importaciones, así que
 * esto lo vigila.
 *
 * Los tipos y las interfaces sí valen: desaparecen al compilar.
 */

const RAIZ = path.join(process.cwd(), 'src');

async function ficheros(dir: string): Promise<string[]> {
  const entradas = await fs.readdir(dir, { withFileTypes: true });
  const salida: string[] = [];
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...(await ficheros(completo)));
    else if (/\.tsx?$/.test(entrada.name)) salida.push(completo);
  }
  return salida;
}

/** Exportaciones admitidas en un módulo de acciones de servidor. */
const PERMITIDO = /^export\s+(async\s+function|type\s|interface\s|\{[^}]*\}\s+from|\*\s+from)/;

describe('módulos «use server»', () => {
  it('sólo exportan funciones async', async () => {
    const todos = await ficheros(RAIZ);
    const culpables: string[] = [];
    let revisados = 0;

    for (const fichero of todos) {
      const texto = await fs.readFile(fichero, 'utf8');
      const primera = texto.split('\n').find((linea) => linea.trim() !== '')?.trim() ?? '';
      if (!/^['"]use server['"];?$/.test(primera)) continue;
      revisados += 1;

      for (const [indice, linea] of texto.split('\n').entries()) {
        if (!linea.startsWith('export')) continue;
        if (PERMITIDO.test(linea)) continue;
        culpables.push(`${path.relative(process.cwd(), fichero)}:${indice + 1} → ${linea.trim()}`);
      }
    }

    expect(revisados).toBeGreaterThan(5);
    expect(culpables).toEqual([]);
  });
});
