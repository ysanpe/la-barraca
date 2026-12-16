// =============================================================================
// limpiar.js — Deja en el texto original solo lo que escribió el autor
//
// Lo usa libros.js. Quita la licencia de Project Gutenberg y aplica los recortes
// y correcciones de cada obra, que están en colecciones/recortes.json.
// =============================================================================

const fs = require('node:fs');
const path = require('node:path');
const { prepararGuion } = require('./guiones.js');
const { aMinusculas, esMayusculas, tituloIngles } = require('./marcas.js');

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

/** Marca con "| " los versos que empiezan en el margen: cambian de línea aunque quepa otra palabra. */
function marcarVersos(texto) {
  const bloques = texto.split(/(\n[ \t]*\n(?:[ \t]*\n)*)/);
  // Ancho habitual de las líneas de prosa, sin contar la última de cada párrafo
  const anchos = bloques.flatMap((bloque) => bloque.split('\n').slice(0, -1)).map((linea) => linea.length).filter(Boolean).sort((a, b) => a - b);
  const ancho = anchos[Math.floor(anchos.length / 2)] - 4;
  return bloques
    .map((bloque) => {
      const lineas = bloque.split('\n');
      if (bloque.trim().split('\n').length < 2 || !/^[^\s#|[]/.test(bloque) || lineas.some((linea) => linea.length > ancho)) return bloque;
      const cabiaMas = lineas.slice(1).some((linea, i) => lineas[i].length + 1 + linea.trim().split(' ')[0].length <= ancho);
      return cabiaMas ? lineas.map((linea) => `| ${linea}`).join('\n') : bloque;
    })
    .join('');
}

// Palabras donde la u que sigue a r, l o n es de verdad una u: "luego", "cruel", "continuo"…
const U_DE_VERDAD = /^(?:c?r|tr|l|ll|n|fl|afl|superfl)u|^(?:estru|destru|continu|congru|menstru|sensual|manual|anual|genuit|denue|diminu)|[rln]uel[ao]s?$/;

/** "Vn cauallo enuejece" → "Un cavallo envejece". Ver { "uveAntigua": true }. */
function separarUves(texto) {
  return texto.replace(/\p{L}+/gu, (palabra) => {
    const uve = (u) => (u === 'U' ? 'V' : 'v');
    let nueva = palabra
      .replace(/^v(?=[^aeiouáéíóúy])/i, (v) => (v === 'V' ? 'U' : 'u'))
      .replace(/(?<=^a)v(?=n)/i, 'u')
      // Entre vocales, salvo en diminutivos: "neciuelo"
      .replace(/(?<=[aeiouáéíóúy])u(?=[aeiouáéíóú])(?!el[ao]s?$)/gi, uve)
      .replace(/(?<=^ad|^des)u(?=ers|ari|arí|entur|ergon|i[aoeó]|í[aoe])/gi, uve);
    if (!U_DE_VERDAD.test(palabra.toLowerCase())) nueva = nueva.replace(/(?<=(?<!p)r|[ln])u(?=[aeiouáéíóú])/gi, uve);
    return nueva;
  });
}

/**
 * Pasa a minúsculas los argumentos en mayúsculas que van, con sangría, al principio de
 * cada cuento. Si el índice trae el mismo argumento en minúsculas y cursiva, se copia de
 * ahí. Si no, solo llevan mayúscula la primera letra y los nombres indicados.
 */
function bajarArgumentos(texto, nombres) {
  const letras = (cadena) => cadena.toUpperCase().replace(/[^\p{L}]/gu, '');
  const delIndice = new Map([...texto.matchAll(/_([^_]+)_/g)].map(([, argumento]) => [letras(argumento), argumento.replace(/\s+/g, ' ')]));
  return texto.replace(/(?<=\n\n)(?: {5}[^\n]*\n)+(?=\n)/g, (bloque) => {
    if (/\p{Ll}/u.test(bloque)) return bloque;
    let argumento = delIndice.get(letras(bloque));
    if (!argumento) {
      argumento = bloque.trim().replace(/\s+/g, ' ').toLowerCase().replace(/^./, (letra) => letra.toUpperCase());
      for (const nombre of nombres) argumento = argumento.replace(new RegExp(`\\b${nombre}\\b`, 'gi'), nombre);
    }
    return `_${argumento.replace(/\.$/, '')}._\n`;
  });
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
 *
 * Para los libros en los que cambia algo de forma regular:
 * - { "patron": "^Part (I+)$", "por": "#: | Part $1" } es una expresión regular, línea a línea.
 *   "#: II | Nombre" es la marca de un capítulo, con su número y su nombre (pueden faltar).
 * - { "titulosBajoNumero": true }: el título va en mayúsculas debajo del número romano.
 * - { "renumerarNotas": true }: si se han quitado notas, numera desde 1 las que quedan.
 * - { "mayusculas": "es" }: pasa a minúsculas los títulos "#: " que van en mayúsculas. Con "en",
 *   pone mayúscula en cada palabra importante, como se hace en inglés.
 * - { "versosSinSangria": true }: los versos empiezan en el margen, como la prosa. Se reconocen
 *   porque cambian de línea aunque todavía quepa otra palabra.
 * - { "uveAntigua": true }: "vn cauallo" pasa a "un cavallo". Antes la u y la v eran una sola
 *   letra; se deja cada una donde suena y no se toca nada más de la ortografía.
 * - { "teatroSeguido": true }: teatro en verso con el nombre delante (ver separarNombres).
 * - { "guion": "ingles" }: otras formas de marcar los personajes (ver guiones.js).
 */
function aplicarRecortes(texto, recortes = []) {
  for (const { errata, correcta } of recortes.filter((recorte) => recorte.errata)) {
    if (texto.split(errata).length !== 2) console.warn(`   ⚠ La errata "${errata}" no aparece exactamente una vez; no se corrige.`);
    else texto = texto.replace(errata, correcta);
  }
  const argumentos = recortes.find((recorte) => recorte.argumentos);
  if (argumentos) texto = bajarArgumentos(texto, argumentos.argumentos);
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
  for (const { patron, por } of recortes.filter((recorte) => recorte.patron)) {
    const cambiado = texto.replace(new RegExp(patron, 'gmu'), por);
    if (cambiado === texto) console.warn(`   ⚠ El patrón "${patron}" no aparece; no cambia nada.`);
    texto = cambiado;
  }
  if (recortes.some((recorte) => recorte.titulosBajoNumero)) {
    texto = texto.replace(/^([IVXL]+)\n\n([^\n]{3,80})\n(?=\n)/gm, (todo, numero, titulo) =>
      esMayusculas(titulo) ? `#: ${numero} | ${aMinusculas(titulo.replace(/\.$/, ''))}\n` : todo
    );
  }
  const mayusculas = recortes.find((recorte) => recorte.mayusculas)?.mayusculas;
  if (mayusculas) {
    const pasar = mayusculas === 'en' ? tituloIngles : aMinusculas;
    texto = texto.replace(/^(#: ?[^|\n]*\| ?)([^\n]+)$/gm, (todo, marca, titulo) => (esMayusculas(titulo) ? marca + pasar(titulo.replace(/(?<!\.)\.$/, '')) : todo));
  }
  if (recortes.some((recorte) => recorte.uveAntigua)) texto = separarUves(texto);
  if (recortes.some((recorte) => recorte.versosSinSangria)) texto = marcarVersos(texto);
  if (recortes.some((recorte) => recorte.renumerarNotas)) {
    const numeros = [...new Set([...texto.matchAll(/^ {0,8}\[(\d+)\] /gm)].map(([, numero]) => numero))];
    texto = texto.replace(/\[(\d+)\]/g, (todo, numero) => (numeros.includes(numero) ? `[${numeros.indexOf(numero) + 1}]` : todo));
  }
  if (recortes.some((recorte) => recorte.teatroSeguido)) texto = separarNombres(texto);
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
  if (notas.length > 0) texto = quitarNotas(texto, notas);
  const guion = recortes.find((recorte) => recorte.guion);
  return guion ? prepararGuion(texto, guion) : texto;
}

/**
 * Teatro en verso con el nombre en la primera línea y los versos sin sangría:
 *
 *   CLARIN [aside].  Say two, if you please;
 *   Don't leave me out when making plaints like these.
 *
 * Lo deja como lo entiende teatro.js: el nombre en su línea y los versos con sangría. Un
 * hueco grande tras el nombre indica que el verso lo empezó otro personaje.
 * Lo que va antes de que hable nadie en la escena son acotaciones.
 */
function separarNombres(texto) {
  const NOMBRE = /^(\p{Lu}[\p{Lu} ]*\p{Lu}\.?)( ?[[(][^\])]+[\])]\.?)?( {2,})(?=\S)/u;
  let hablan = false;
  let primero = false; // justo después de "### Scene I", donde va la lista de personajes
  // Las acotaciones que ocupan su propia línea, en su propio bloque
  // Algunas no llevan el corchete final: acaban con su línea
  const cerrado = texto
    .split(/(\n[ \t]*\n)/)
    .map((trozo) => trozo.split('\n').map((linea, i, lineas) => (/^\[[^\]]*$/.test(linea) && !lineas.slice(i + 1).some((otra) => /^[^[]*\]/.test(otra)) ? `${linea}]` : linea)).join('\n'))
    .join('');
  const bloques = cerrado.replace(/^(\[[^\]]+\])$/gm, '\n$1\n').split(/\n[ \t]*\n/).map((bloque) => bloque.replace(/^\n+|\s+$/g, ''));
  return bloques
    .filter(Boolean)
    .map((bloque) => {
      const eraPrimero = primero;
      primero = bloque.startsWith('### ');
      if (bloque.startsWith('#')) {
        hablan = false;
        return bloque;
      }
      if (/^ /.test(bloque) || (eraPrimero && bloque.length < 120)) return bloque;
      if (/^\[[^\]]+\]$/.test(bloque)) return `_${bloque}_`;
      const versos = (lineas) => lineas.map((linea) => `    ${linea.replace(/\[[^\]]+\]/g, '_$&_')}`).join('\n');
      const [inicio, nombre, aparte = '', hueco] = bloque.match(NOMBRE) ?? [];
      if (nombre) {
        hablan = true;
        const [linea, ...resto] = bloque.slice(inicio.length).split('\n');
        const comienzo = hueco.length > 2 ? ' '.repeat(hueco.length + 4) + linea : linea;
        return `${nombre}${aparte && ` _${aparte.trim()}_`}\n\n${versos([comienzo, ...resto])}`;
      }
      if (hablan) return versos(bloque.split('\n'));
      return `_${esMayusculas(bloque) ? aMinusculas(bloque) : bloque}_`;
    })
    .join('\n\n');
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

module.exports = { separarUves, limpiarTexto, vieneDeGutenbergDE, leerRecortes, aplicarRecortes };
