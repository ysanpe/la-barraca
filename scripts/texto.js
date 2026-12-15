// =============================================================================
// texto.js — Lee los textos planos de Project Gutenberg
//
// Lo usa libros.js para pasarlos a nuestro formato. En estos textos, los bloques se separan
// con líneas en blanco, y la sangría indica qué es cada cosa:
//   - sin sangría: párrafo normal
//   - con sangría: cita, carta o recorte de prensa
//   - sangría y líneas cortas: versos
//   - muy a la derecha: firma o fecha de una carta
// Además, _esto_ son cursivas y una línea de asteriscos separa escenas.
//
// Eso vale para la prosa. El teatro y la poesía tienen sus propias reglas, en
// teatro.js y poesia.js; el formato de cada obra se indica en su colección.
// =============================================================================

const { escaparHtml, formatear, unirLineas, sangria, aMinusculas, esMayusculas } = require('./marcas.js');
const { leerPoesia } = require('./poesia.js');
const { leerTeatro } = require('./teatro.js');

// -----------------------------------------------------------------------------
// Limpieza previa: marcas de ilustración, notas y encabezado
// -----------------------------------------------------------------------------

/**
 * Quita las marcas "[Illustration: pie de foto]", porque no tenemos el dibujo.
 * Excepción: si tras los dos puntos hay una línea en blanco, lo de dentro no es
 * un pie, sino texto de la obra (los conjuros de Charles Dexter Ward): se conserva.
 */
function quitarIlustraciones(texto) {
  return texto
    .replace(/\[Illustration:[ ]*\n\s*\n([^\]]*)\]/g, '$1')
    .replace(/\[Illustration[^\]]*\](\[\d+\])?/g, '');
}

/** Separa las notas del transcriptor y las notas al pie del resto del texto. */
function separarNotas(texto) {
  const notas = [];
  const guardar = (_, nota) => {
    notas.push(formatear(unirLineas(nota.split('\n'))));
    return '';
  };
  const resto = texto
    .replace(/\[(Transcriber['’]s note:[^\]]*)\]/gi, guardar)
    .replace(/\[((?:Footnote|Nota) \d+:[^\]]*)\]/g, guardar)
    // En los libros franceses, la nota es un bloque con sangría: "  [1] Environ 106 mètres."
    .replace(/(?<=\n[ \t]*\n) {0,8}(\[\d+\] [^\n]+(?:\n {0,8}\S[^\n]*)*)(?=\n[ \t]*(?:\n|$))/g, guardar)
    // Sin corchetes, la nota ocupa el final del archivo
    .replace(/^(Transcriber['’]s note:\s*\n[\s\S]*)$/im, guardar);
  return { resto, notas };
}

/** Quita el título y el autor del principio: la página ya los muestra. */
function quitarEncabezado(bloques) {
  const firma = bloques.slice(0, 4).findIndex((bloque) => /^\s*by\s+\S/i.test(bloque) && bloque.length < 80);
  const resto = bloques.slice(firma + 1);
  // "Author of ..." es la presentación de la revista, no parte de la obra
  return /^\s*Author of /.test(resto[0] ?? '') ? resto.slice(1) : resto;
}

// -----------------------------------------------------------------------------
// Bloques
// -----------------------------------------------------------------------------

/**
 * Si el bloque es un título de capítulo, devuelve su número y su nombre.
 * Formas que aparecen: "2", "XII.", "-I-", "_1. The Horror in Clay._",
 * "Erstes Kapitel", "ERSTE VIGILIE.", "PREMIÈRE PARTIE", "CHAPITRE PREMIER",
 * "CHAPTER II.", "LETTER I.", "VOLUME I", "PART FIRST", "CAPITULO II" y "SEGUNDA PARTE".
 * También "## El fardo" y "#: II | La puerta": los que se señalan en colecciones/recortes.json.
 */
function leerCapitulo(bloque) {
  const linea = bloque.trim();
  if (/^## [^\n]+$/.test(linea)) return { numero: null, nombre: linea.slice(3) };
  const senalado = linea.match(/^#: ?([^|\n]*)\|([^|\n]*)$/);
  if (senalado) return { numero: senalado[1].trim() || null, nombre: senalado[2].trim() || null };
  const conNombre = linea.match(/^_(\d+)\. (.+?)\.?_$/);
  if (conNombre) return { numero: conNombre[1], nombre: conNombre[2] };
  const aleman = linea.match(/^(\p{Lu}\p{L}+) (Kapitel|KAPITEL|VIGILIE)\.?$/u);
  if (aleman) return { numero: null, nombre: aleman.slice(1).map((palabra) => palabra[0] + palabra.slice(1).toLowerCase()).join(' ') };
  if (/^(PREMI[EÈ]RE|SECONDE|(DEUX|TROIS|QUATR)I[EÈ]ME) PARTIE$/.test(linea)) {
    return { numero: null, nombre: aMinusculas(linea.replace(/I[EÈ](?=[RM]E)/, 'IÈ')) };
  }
  if (linea === 'ÉPILOGUE') return { numero: null, nombre: 'Épilogue' };
  const frances = linea.match(/^CHAPITRE (PREMIER|[IVXL]+)$/);
  if (frances) return { numero: frances[1] === 'PREMIER' ? 'I' : frances[1], nombre: null };
  const espanol = linea.match(/^CAP[IÍ]TULO ([IVXL]+)\.?$/);
  if (espanol) return { numero: espanol[1], nombre: null };
  if (/^((PRIMERA|SEGUNDA) PARTE|INTRODUCCIÓN|CONCLUSIÓN|PRÓLOGO|POST-PRÓLOGO|ORACIÓN FÚNEBRE POR MODO DE EPÍLOGO)$/.test(linea)) return { numero: null, nombre: aMinusculas(linea) };
  const ingles = linea.match(/^CHAPTER ([IVXL]+)(?:\.?|—(\p{Lu}+))$/u);
  if (ingles) return { numero: ingles[1], nombre: ingles[2] ? tituloIngles(ingles[2]) : null };
  const conNumero = linea.match(/^(LETTER|VOLUME|PART|Book) ([IVX]+|FIRST|SECOND)\.?$/);
  if (conNumero) return { numero: null, nombre: `${tituloIngles(conNumero[1])} ${/^[IVX]+$/.test(conNumero[2]) ? conNumero[2] : tituloIngles(conNumero[2])}` };
  if (/^(CONCLUSION|DEDICATION|THE CUSTOM-HOUSE)\.?$/.test(linea)) return { numero: null, nombre: tituloIngles(linea) };
  const soloNumero = linea.match(/^(\d{1,2}|[IVXL]+)\.?$|^-([IVXL]+)-$/);
  return soloNumero ? { numero: soloNumero[1] ?? soloNumero[2], nombre: null } : null;
}

/**
 * Algunos libros no numeran los capítulos: su título es una línea suelta con
 * cuatro líneas en blanco delante. Si hay menos de tres, no son capítulos.
 */
function buscarTitulosSueltos(texto) {
  const titulos = [...`\n\n\n\n\n${texto.trimStart()}`.matchAll(/\n{5}(\p{Lu}[^\n]{2,40}[\p{L}])(?=\n\n)/gu)].map(([, titulo]) => titulo);
  return new Set(titulos.length < 3 || titulos.some(leerCapitulo) ? [] : titulos);
}

/** "LE BOHÉMIEN A L'ÉCOLE" → "Le bohémien à l'école" (antes no se ponían tildes a la A) */
function tituloFrances(titulo) {
  return aMinusculas(titulo.replace(/_/g, '').replace(/(?<=^| )A(?= )/g, 'À').replace(/(?<!\.)\.$/, ''));
}

// Palabras que van en minúscula en los títulos en inglés
const MENORES = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);

/** "THE SIEGE OF THE ROUND-HOUSE" → "The Siege of the Round-House" */
function tituloIngles(titulo) {
  return titulo
    .replace(/_/g, '')
    .replace(/(?<=\p{L}{2})\.$/u, '')
    .toLowerCase()
    .replace(/\p{L}[\p{L}'’]*/gu, (palabra, posicion, todo) => {
      const esPrimera = /(^|: )\P{L}*$/u.test(todo.slice(0, posicion));
      return MENORES.has(palabra) && !esPrimera ? palabra : palabra[0].toUpperCase() + palabra.slice(1);
    });
}

/** Quita la sangría común a todas las líneas. */
function sinMargen(lineas) {
  const minima = Math.min(...lineas.map(sangria));
  return lineas.map((linea) => linea.slice(minima)).join('\n');
}

/** Decide qué es un bloque y lo convierte en HTML (sin la etiqueta exterior). */
function leerBloque(bloque) {
  const lineas = bloque.split('\n').filter((linea) => linea.trim());
  if (/^[\s*]+$/.test(bloque)) return { tipo: 'separador' };
  if (/^(THE END\.?|ENDE|Ende|Ende des Märchens\.)$/.test(bloque.trim())) return { tipo: 'centrado', html: bloque.trim() };
  if (/^FIN\.?$/.test(bloque.trim())) return { tipo: 'centrado', html: 'FIN' };
  if (/^FIN DE LA \p{Lu}+ PARTIE\.?$/u.test(bloque.trim())) return { tipo: 'centrado', html: tituloFrances(bloque.trim()) };
  // Esquema dibujado con letras (el orden de batalla de Trafalgar): se deja tal cual
  if (lineas.length > 3 && lineas.every((linea) => /([+|]|\}( \w+\.)?)\s*$/.test(linea))) return { tipo: 'html', html: `<pre tabindex="0">${escaparHtml(sinMargen(lineas))}</pre>` };

  // Estrofa señalada a mano en recortes.json, porque sus versos son largos como la prosa
  if (lineas.every((linea) => linea.startsWith('| '))) return { tipo: 'verso', html: formatear(lineas.map((linea) => linea.slice(2)).join('\n')) };

  const minima = Math.min(...lineas.map(sangria));
  if (minima === 0) return { tipo: 'parrafo', html: formatear(unirLineas(lineas)) };

  const conSaltos = () => formatear(lineas.map((linea) => linea.trim()).join('\n')).replace(/\n/g, '<br>');
  if (minima >= 40 || (lineas.length === 1 && /^\s{20,}--/.test(bloque))) return { tipo: 'firma', html: conSaltos() };
  if (lineas.length === 1 && minima >= 8) return { tipo: 'centrado', html: formatear(bloque.trim()) };

  const sonCortas = lineas.length > 1 && lineas.every((linea) => linea.trim().length < 52);
  if (sonCortas) {
    // En los versos conservamos la sangría de cada línea respecto a las demás
    const versos = lineas.map((linea) => ' '.repeat(sangria(linea) - minima) + linea.trim()).join('\n');
    return { tipo: 'verso', html: formatear(versos) };
  }
  // El autor de una cita va en su propia línea: "...pre-existence."--Charles Lamb
  const cita = unirLineas(lineas).replace(/(["”])\s*--([^-"”]{3,60})$/, '$1\n--$2');
  return { tipo: 'cita', html: formatear(cita).replace('\n', '<br>') };
}

// -----------------------------------------------------------------------------
// Conversión completa
// -----------------------------------------------------------------------------

/** ¿Acaba de empezar un capítulo numerado ("CHAPTER II" o un número centrado) aún sin título? */
function actualEsperaTitulo({ numero, nombre, partes }, anterior) {
  return numero !== null && !nombre && partes.length === 0 && /^(CHAPTER | {8}[IVXL]+\.?$)/.test(anterior);
}

/** Lee una obra en prosa: capítulos con sus partes, y notas. */
function leerProsa(texto) {
  const { resto, notas } = separarNotas(quitarIlustraciones(texto));
  const bloques = quitarEncabezado(resto.split(/\n[ \t]*\n/).filter((bloque) => bloque.trim()));

  let anterior = '';
  const titulosSueltos = buscarTitulosSueltos(resto);

  // Con títulos señalados a mano, los números romanos son divisiones dentro de cada cuento
  const conTitulosMarcados = /^## /m.test(resto);

  const capitulos = [{ numero: null, nombre: null, partes: [] }];
  for (const bloque of bloques) {
    // En los libros ingleses, el título va en mayúsculas debajo del número
    const esTitulo = actualEsperaTitulo(capitulos.at(-1), anterior) && esMayusculas(bloque) && /^[^\n]{1,70}$/.test(bloque.trim());
    if (esTitulo) {
      capitulos.at(-1).nombre = tituloIngles(bloque.trim());
      anterior = bloque.trim();
      continue;
    }
    // Tras "CHAPITRE XXIII", el bloque "CONCLUSION." es su título, no otro capítulo
    let capitulo = titulosSueltos.has(bloque.trim()) ? { numero: null, nombre: bloque.trim() } : leerCapitulo(bloque);
    if (/^CHAPITRE /.test(anterior)) capitulo = null;
    const actual = capitulos.at(-1);
    const subtitulo = bloque.trim().match(/^### ([^\n]+)$/)?.[1] ?? (conTitulosMarcados && capitulo?.numero);
    if (subtitulo) {
      actual.partes.push({ tipo: 'subtitulo', html: formatear(subtitulo) });
    } else if (conTitulosMarcados && /^(##|[IVXL]+$)/.test(anterior) && esMayusculas(bloque)) {
      actual.partes.push({ tipo: 'centrado', html: formatear(unirLineas(bloque.trim().split('\n'))) }); // entradilla del cuento
    } else if (capitulo) {
      capitulos.push({ ...capitulo, conGuiones: bloque.trim().startsWith('-'), partes: [] });
    } else if (/ KAPITEL$/.test(anterior) && /^.{1,70}$/.test(bloque.trim())) {
      // "ERSTES KAPITEL" y, en el bloque siguiente, "Verhaftung"
      Object.assign(actual, { numero: actual.nombre, nombre: bloque.trim() });
    } else if (/^CHAPITRE /.test(anterior) && /^[^\n]{1,70}$/.test(bloque.trim())) {
      actual.nombre = tituloFrances(bloque.trim()); // "CHAPITRE II" y, en el bloque siguiente, "L'ÉVASION"
    } else if (actual.conGuiones && !actual.nombre && actual.partes.length === 0 && /^.{1,60}$/.test(bloque.trim())) {
      actual.nombre = bloque.trim(); // "-I-" y, en el bloque siguiente, "Perdido"
    } else {
      actual.partes.push(leerBloque(bloque));
    }
    anterior = bloque.trim();
    if (capitulo && sangria(bloque) >= 8) anterior = `        ${anterior}`;
  }

  // Lo que hay antes del primer título puede ser una cita inicial (si el primer
  // título es el 1) o el propio capítulo 1, que a veces no lleva título
  const primero = capitulos[1]?.numero;
  if (primero === '2') capitulos[0].numero = '1';
  if (primero === 'II') capitulos[0].numero = 'I';
  return { capitulos, notas };
}

/** Obra de teatro, con sus notas al pie aparte. */
function leerTeatroConNotas(texto) {
  const { resto, notas } = separarNotas(texto);
  return { ...leerTeatro(resto), notas };
}

const LECTORES = { prosa: leerProsa, teatro: leerTeatroConNotas, poesia: leerPoesia };

/**
 * Convierte el texto de una obra.
 *
 * Devuelve los capítulos con sus partes, cada una con su tipo. libros.js las guarda
 * en nuestro formato, numera los párrafos y crea el HTML del lector.
 *
 * @param {string} texto
 * @param {'prosa'|'teatro'|'poesia'} [formato]
 * @returns {{capitulos: {numero: ?string, nombre: ?string, entrada: ?string, partes: {tipo: string, html: ?string}[]}[], notas: string[]}}
 */
function convertirTexto(texto, formato = 'prosa') {
  // En Windows, Git guarda los saltos de línea como \r\n: los igualamos
  const { capitulos, notas } = LECTORES[formato](texto.replace(/\r\n/g, '\n'));
  // Una línea de asteriscos al final de un capítulo no separa nada
  for (const { partes } of capitulos) while (partes.at(-1)?.tipo === 'separador') partes.pop();
  if (capitulos[0].partes.length === 0 && !capitulos[0].nombre && !capitulos[0].numero) capitulos.shift();

  return { notas, capitulos: capitulos.map(({ numero, nombre, entrada, partes }) => ({ numero, nombre, entrada, partes })) };
}

module.exports = { convertirTexto };
