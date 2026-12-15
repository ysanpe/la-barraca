// =============================================================================
// texto.js — Convierte los textos planos de Project Gutenberg en HTML
//
// Lo usa web.js para crear el lector. En estos textos, los bloques se separan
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

const { escaparHtml, formatear, unirLineas, sangria } = require('./marcas.js');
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
 * Formas que aparecen: "2", "XII.", "-I-", "_1. The Horror in Clay._"
 */
function leerCapitulo(bloque) {
  const linea = bloque.trim();
  const conNombre = linea.match(/^_(\d+)\. (.+?)\.?_$/);
  if (conNombre) return { numero: conNombre[1], nombre: conNombre[2] };
  const soloNumero = linea.match(/^(\d{1,2}|[IVXL]+)\.?$|^-([IVXL]+)-$/);
  return soloNumero ? { numero: soloNumero[1] ?? soloNumero[2], nombre: null } : null;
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
  if (bloque.trim() === 'THE END') return { tipo: 'centrado', html: 'THE END' };
  // Esquema dibujado con letras (el orden de batalla de Trafalgar): se deja tal cual
  if (lineas.length > 3 && lineas.every((linea) => /[+|]\s*$/.test(linea))) return { tipo: 'html', html: `<pre tabindex="0">${escaparHtml(sinMargen(lineas))}</pre>` };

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

/** Lee una obra en prosa: capítulos con sus partes, y notas. */
function leerProsa(texto) {
  const { resto, notas } = separarNotas(quitarIlustraciones(texto));
  const bloques = quitarEncabezado(resto.split(/\n[ \t]*\n/).filter((bloque) => bloque.trim()));

  const capitulos = [{ numero: null, nombre: null, partes: [] }];
  for (const bloque of bloques) {
    const capitulo = leerCapitulo(bloque);
    const actual = capitulos.at(-1);
    if (capitulo) {
      capitulos.push({ ...capitulo, conGuiones: bloque.trim().startsWith('-'), partes: [] });
    } else if (actual.conGuiones && !actual.nombre && actual.partes.length === 0 && /^.{1,60}$/.test(bloque.trim())) {
      actual.nombre = bloque.trim(); // "-I-" y, en el bloque siguiente, "Perdido"
    } else {
      actual.partes.push(leerBloque(bloque));
    }
  }

  // Lo que hay antes del primer título puede ser una cita inicial (si el primer
  // título es el 1) o el propio capítulo 1, que a veces no lleva título
  const primero = capitulos[1]?.numero;
  if (primero === '2') capitulos[0].numero = '1';
  if (primero === 'II') capitulos[0].numero = 'I';
  return { capitulos, notas };
}

const LECTORES = { prosa: leerProsa, teatro: leerTeatro, poesia: leerPoesia };

/**
 * Convierte el texto de una obra.
 *
 * Cada párrafo recibe un identificador (p-1, p-2...). Sirven para recordar por
 * dónde iba la lectura y, en el futuro, para sincronizar el texto con el audio.
 *
 * @param {string} texto
 * @param {'prosa'|'teatro'|'poesia'} [formato]
 * @returns {{capitulos: {numero: ?string, nombre: ?string, entrada: ?string, html: string}[], notas: string[]}}
 */
function convertirTexto(texto, formato = 'prosa') {
  // En Windows, Git guarda los saltos de línea como \r\n: los igualamos
  const { capitulos, notas } = LECTORES[formato](texto.replace(/\r\n/g, '\n'));
  // Una línea de asteriscos al final de un capítulo no separa nada
  for (const { partes } of capitulos) while (partes.at(-1)?.tipo === 'separador') partes.pop();
  if (capitulos[0].partes.length === 0 && !capitulos[0].nombre && !capitulos[0].numero) capitulos.shift();

  let contador = 0;
  const aHtml = ({ tipo, html }) => {
    if (tipo === 'separador') return '<hr>';
    if (tipo === 'html') return html;
    if (tipo === 'subtitulo') return `<h3>${html}</h3>`;
    contador++;
    return `<p id="p-${contador}"${tipo === 'parrafo' ? '' : ` class="${tipo}"`}>${html}</p>`;
  };

  return {
    notas,
    capitulos: capitulos.map(({ numero, nombre, entrada, partes }) => ({ numero, nombre, entrada, html: partes.map(aHtml).join('\n') })),
  };
}

module.exports = { convertirTexto, escaparHtml };
