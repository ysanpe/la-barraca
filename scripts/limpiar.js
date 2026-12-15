// =============================================================================
// limpiar.js — Deja en el texto original solo lo que escribió el autor
//
// Lo usa libros.js. Quita la licencia de Project Gutenberg y aplica los recortes
// y correcciones de cada obra, que están en colecciones/recortes.json.
// =============================================================================

const fs = require('node:fs');
const path = require('node:path');

const RUTA_RECORTES = path.join(__dirname, '..', 'colecciones', 'recortes.json');

/**
 * Quita la cabecera y el pie de licencia de Project Gutenberg.
 *
 * Los textos tienen esta forma:
 *   ...licencia...
 *   *** START OF THE PROJECT GUTENBERG EBOOK TÍTULO ***
 *   ...la obra...
 *   *** END OF THE PROJECT GUTENBERG EBOOK TÍTULO ***
 *   ...licencia...
 *
 * Algunos libros antiguos dicen "THIS" en lugar de "THE", así que la
 * expresión regular acepta ambas. La "i" final ignora mayúsculas/minúsculas.
 */
function limpiarTexto(texto) {
  // Normalizamos saltos de línea de Windows (\r\n) a \n y quitamos el BOM inicial
  let limpio = texto.replace(/^﻿/, '').replace(/\r\n/g, '\n');

  const marcaInicio = /\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i;
  const marcaFin = /\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i;

  const inicio = limpio.match(marcaInicio);
  if (inicio) {
    // Nos quedamos con lo que va DESPUÉS de la línea de inicio
    limpio = limpio.slice(inicio.index + inicio[0].length);
  } else {
    console.warn('   ⚠ No se encontró la marca de inicio; se guarda la cabecera tal cual.');
  }

  const fin = limpio.match(marcaFin);
  if (fin) {
    // Nos quedamos con lo que va ANTES de la línea de fin
    limpio = limpio.slice(0, fin.index);
  } else {
    console.warn('   ⚠ No se encontró la marca de fin; se guarda el pie tal cual.');
  }

  return limpio.trim() + '\n';
}

/**
 * Projekt Gutenberg-DE es otra organización, sin relación con Project Gutenberg,
 * y limita el uso de sus textos. Algunos libros en alemán salieron de allí.
 */
function vieneDeGutenbergDE(texto) {
  return /Proje[ck]t Gutenberg[- ](of )?DE\b/.test(texto);
}

/** Lee los recortes: para cada id, los fragmentos que no escribió el autor. */
function leerRecortes() {
  if (!fs.existsSync(RUTA_RECORTES)) return {};
  return JSON.parse(fs.readFileSync(RUTA_RECORTES, 'utf-8'));
}

/**
 * Quita del texto las presentaciones de la revista y otros añadidos ajenos.
 *
 * Cada recorte tiene dos frases, "desde" y "hasta": se borra todo lo que hay
 * entre ellas, ambas incluidas. Sin "desde", se borra desde el principio; sin
 * "hasta", hasta el final. Si no se encuentran, se avisa y no se toca nada.
 *
 * También puede ser { "nota": 3 }: quita esa nota al pie, si no es del autor.
 * O { "errata": "variolaban", "correcta": "bariolaban" }: corrige una errata de
 * imprenta, siempre que el propio libro la reconozca o sea evidente. También sirve
 * para pasar a minúsculas los títulos en alemán, que un programa no sabe escribir.
 *
 * Y { "ilustraciones": true } quita las marcas de ilustración con sus pies, en los
 * libros donde los pies ocupan varios bloques y podrían confundirse con el texto.
 *
 * { "titulo": "EL FARDO", "como": "El fardo" } señala el título de un cuento o poema, para
 * que el lector lo reconozca (queda como "## El fardo"). "subtitulo" hace lo mismo con
 * las divisiones menores ("### "). Y { "notas": true } quita todas las notas al pie, en
 * las ediciones en las que son de otra persona. { "negritas": true } convierte "#así#".
 * { "verso": "En la tranquila noche" } señala la estrofa que empieza así, si el lector la
 * confunde con prosa porque sus versos son largos.
 */
function aplicarRecortes(texto, recortes = []) {
  for (const { errata, correcta } of recortes.filter((recorte) => recorte.errata)) {
    if (texto.split(errata).length !== 2) console.warn(`   ⚠ La errata "${errata}" no aparece exactamente una vez; no se corrige.`);
    else texto = texto.replace(errata, correcta);
  }
  for (const { desde = '', hasta } of recortes.filter((recorte) => recorte.desde || recorte.hasta)) {
    const inicio = texto.indexOf(desde);
    const finHasta = hasta === undefined ? texto.length : texto.indexOf(hasta, inicio);
    if (inicio === -1 || finHasta === -1) {
      console.warn(`   ⚠ No se encontró el fragmento que había que quitar: "${desde || hasta}..."`);
      continue;
    }
    const antes = texto.slice(0, inicio).trimEnd();
    const despues = texto.slice(finHasta + (hasta ?? '').length).replace(/^\s*\n/, ''); // sin líneas en blanco sobrantes
    texto = [antes, despues].filter(Boolean).join('\n\n');
    if (hasta === undefined) texto += '\n';
  }
  if (recortes.some((recorte) => recorte.ilustraciones)) {
    texto = texto.replace(/\[(?:Illustration|Ilustración)(?:[^[\]]|\[[^[\]]*\])*\]/g, '');
  }
  for (const recorte of recortes.filter(({ titulo, subtitulo }) => titulo || subtitulo)) {
    const buscado = recorte.titulo ?? recorte.subtitulo;
    const linea = new RegExp(`^ *${buscado.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} *$`, 'gm');
    if ((texto.match(linea) ?? []).length !== 1) console.warn(`   ⚠ El título "${buscado}" no aparece exactamente una vez; no se marca.`);
    else texto = texto.replace(linea, () => `${recorte.titulo ? '##' : '###'} ${recorte.como ?? buscado}`);
  }
  for (const { verso } of recortes.filter((recorte) => recorte.verso)) {
    const estrofa = texto.split(/\n\s*\n/).find((bloque) => bloque.trim().startsWith(verso));
    if (!estrofa) console.warn(`   ⚠ No se encontró la estrofa "${verso}"`);
    else texto = texto.replace(estrofa, () => estrofa.split('\n').map((linea) => `| ${linea.trim()}`).join('\n'));
  }
  if (recortes.some((recorte) => recorte.notas)) {
    texto = texto.replace(/\n\[Footnote \d+ ?[.:][\s\S]*?\]\n(?=\s*\n|$)/g, '\n').replace(/\[\d+\]/g, '');
    // En esas ediciones, la nota con asterisco es la del autor: se conserva
    texto = texto.replace('[*]', '[1]').replace('[*: ', '[Nota 1: ');
  }
  // "#así#" es negrita en algunos libros; la dejamos en cursiva, que el lector ya entiende
  if (recortes.some((recorte) => recorte.negritas)) texto = texto.replace(/#([^#\n]+)#/g, '_$1_');
  const notas = recortes.filter((recorte) => recorte.nota).map((recorte) => recorte.nota);
  return notas.length > 0 ? quitarNotas(texto, notas) : texto;
}

/**
 * Quita las notas al pie indicadas y sus llamadas, y vuelve a numerar el resto.
 * Formas: "[Nota 1: texto]" o un bloque con sangría que empieza por "[1]".
 */
function quitarNotas(texto, numeros) {
  for (const numero of numeros) {
    const nota = new RegExp(`\\n\\[Nota ${numero}:[^\\]]*\\]\\n|\\n +\\[${numero}\\] [\\s\\S]*?\\n(?=\\s*\\n)`);
    if (!nota.test(texto)) console.warn(`   ⚠ No se encontró la nota ${numero}`);
    texto = texto.replace(nota, '').replace(`[${numero}]`, '');
  }
  const quedan = [...texto.matchAll(/\[Nota (\d+):/g)].map((coincidencia) => coincidencia[1]);
  return texto.replace(/\[(Nota )?(\d+)(?=[:\]])/g, (todo, palabra = '', numero) =>
    quedan.includes(numero) ? `[${palabra}${quedan.indexOf(numero) + 1}` : todo
  );
}

module.exports = { limpiarTexto, vieneDeGutenbergDE, leerRecortes, aplicarRecortes };
