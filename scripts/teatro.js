// =============================================================================
// teatro.js — Lee las obras de teatro
//
// Lo usa texto.js. Formas que aparecen en los textos de Project Gutenberg:
//   - "ACTO PRIMERO." o "JORNADA PRIMERA.": cada uno es un capítulo
//   - "## Escena primera": títulos señalados a mano en colecciones/recortes.json
//   - "ESCENA II." y, debajo, los personajes que están en escena
//   - "ROSAURA." en su línea y, debajo, sus versos con sangría
//   - "D. DIE. ¿No han venido todavía?": nombre y texto seguidos (teatro en prosa)
//   - "(_Vase._)": acotación, es decir, indicación para los actores
//   - "@ HAMLET." y "@@ HORACIO y MARCELO.": quién habla y quiénes están en escena,
//     señalados por guiones.js
//   - "@: Dwight _(riendo)_. | Claro que sí.": nombre y texto seguidos, señalados a mano
// =============================================================================

const { formatear, unirLineas, sangria, separarBloques, sangriaHabitual, formatearVersos, aMinusculas, esMayusculas } = require('./marcas.js');

const ACTO = /^(ACTO|JORNADA) \p{Lu}+\.$/u;
const ESCENA = /^ESCENA\.? \p{Lu}+\.$/u;
// Las acotaciones pueden nombrar a alguien: "(_Enter_ LULU _with bag._)" o "(INA _sits._)"
const ACOTACION = /^(\(_[^_]*_\)|_\([^_]*\)_|_[^_]*_|\(_[^()]*\)|\([\p{Lu}. ]+ _[^()]*\))\.?$/u;
// Nombre y texto en la misma línea: "RITA. Sí, señor." o "D.ª FCA. (_Aparte._) No."
const REPARTO = /^(## )?(Personas|Personajes|(Les )?Personnages|(I )?Personaggi|Characters|Interlocutores|.*personæ)/i;
const NOMBRE_SEGUIDO = /^(D\.ª? \p{Lu}{2,4}\.|\p{Lu}{3,}\.)(?=[ \n])/u;

/** Títulos anteriores al primer acto: dedicatoria, prólogo y reparto. */
function leerTituloPreliminar(bloque) {
  const texto = unirLineas(bloque.split('\n')).replace(/(?<!etc)\.$/, '');
  return /^(PERSONAS|EL PRÓLOGO|AL EXCELENTÍSIMO)/.test(texto) ? aMinusculas(texto) : null;
}

/**
 * Convierte el reparto en una lista. Puede venir en dos columnas (personajes a
 * izquierda y derecha, cada uno con su actor), que ponemos una detrás de otra.
 */
function leerReparto(bloque) {
  const lineas = bloque.split('\n');
  // La segunda columna empieza donde todas las líneas largas tienen texto tras dos espacios
  let columna = Infinity;
  for (let c = sangria(lineas[0]) + 3; c < 60; c++) {
    const largas = lineas.filter((linea) => linea.length > c);
    if (largas.length > 1 && largas.every((linea) => linea[c] !== ' ' && linea.slice(c - 2, c) === '  ')) columna = c;
  }
  const personas = [...lineas.map((linea) => linea.slice(0, columna)), ...lineas.map((linea) => linea.slice(columna))];
  const filas = personas
    .map((persona) => persona.trim().split(/ {2,}/).join(' — '))
    .filter(Boolean)
    .map((persona) => `<li>${formatear(persona)}</li>`);
  return `<ul class="reparto">${filas.join('')}</ul>`;
}

/** Devuelve los capítulos (actos) con sus partes, que texto.js pasa a HTML. */
function leerTeatro(texto) {
  const bloques = separarBloques(texto);
  const base = sangriaHabitual(bloques);
  const capitulos = [{ numero: null, nombre: null, partes: [] }];
  let empezada = false; // true desde el primer acto
  let trasEscena = false; // true justo después de "ESCENA...", donde va la lista de personajes

  bloques.forEach((bloque, i) => {
    const { partes } = capitulos.at(-1);
    const seguido = unirLineas(bloque.split('\n'));
    const conSangria = sangria(bloque) > 0;
    const eraEscena = trasEscena;
    trasEscena = false;

    if (/^[\s*]+$/.test(bloque)) {
      partes.push({ tipo: 'separador' });
    } else if (bloque.startsWith('### ')) {
      trasEscena = 'señalada';
      partes.push({ tipo: 'subtitulo', html: formatear(bloque.slice(4)) });
    } else if (bloque.startsWith('## ')) {
      // Título señalado a mano en recortes.json: en "Luces de bohemia" no hay actos, solo escenas
      empezada = !REPARTO.test(bloque);
      capitulos.push({ numero: null, nombre: bloque.slice(3), partes: [] });
    } else if (bloque.startsWith('@@ ')) {
      partes.push({ tipo: 'presentes', html: formatear(seguido.slice(3)) });
    } else if (bloque.startsWith('@: ')) {
      const [, nombre, texto] = seguido.match(/^@: ([^|]+?) *\| *(.*)$/);
      // El nombre, en mayúsculas; lo que hace al hablar, no
      const enMayusculas = nombre.replace(/_[^_]*_|[^_]+/g, (trozo) => (trozo.startsWith('_') ? trozo : trozo.toUpperCase()));
      partes.push({ tipo: 'parrafo', html: `<span class="nombre">${formatear(enMayusculas)}</span> ${formatear(texto)}` });
    } else if (bloque.startsWith('@ ')) {
      partes.push({ tipo: 'personaje', html: formatear(seguido.slice(2)) });
    } else if (ACTO.test(bloque)) {
      empezada = true;
      capitulos.push({ numero: null, nombre: aMinusculas(bloque.slice(0, -1)), partes: [] });
    } else if (!empezada) {
      const titulo = leerTituloPreliminar(bloque);
      if (titulo) capitulos.push({ numero: null, nombre: titulo, partes: [] });
      else if (!conSangria) partes.push({ tipo: 'parrafo', html: formatear(seguido) });
      else if (capitulos.at(-1).nombre?.match(REPARTO)) {
        // Si cada personaje viene en su propio bloque, los juntamos en una sola lista
        const anterior = partes.at(-1);
        if (anterior?.tipo === 'html') anterior.html = (anterior.html + leerReparto(bloque)).replace('</ul><ul class="reparto">', '');
        else partes.push({ tipo: 'html', html: leerReparto(bloque) });
      }
      else partes.push({ tipo: 'firma', html: formatear(seguido) });
    } else if (ESCENA.test(bloque)) {
      trasEscena = true;
      partes.push({ tipo: 'subtitulo', html: formatear(aMinusculas(bloque.replace('ESCENA.', 'ESCENA').slice(0, -1)).replace(/ ([ivx]+)$/, (numero) => numero.toUpperCase())) });
    } else if (conSangria) {
      partes.push({ tipo: 'verso', html: formatearVersos(bloque, base) });
    } else if (eraEscena && !ACOTACION.test(seguido) && (eraEscena === 'señalada' || esMayusculas(bloque))) {
      partes.push({ tipo: 'presentes', html: formatear(seguido) });
    } else if (/^FIN\.?$/.test(bloque)) {
      partes.push({ tipo: 'centrado', html: bloque });
    } else if (NOMBRE_SEGUIDO.test(bloque)) {
      const [nombre] = bloque.match(NOMBRE_SEGUIDO);
      partes.push({ tipo: 'parrafo', html: `<span class="nombre">${formatear(nombre)}</span> ${formatear(seguido.slice(nombre.length).trim())}` });
    } else if ((esMayusculas(bloque) && !(bloque.startsWith('(') && ACOTACION.test(seguido))) || (/^_\p{L}+\._$/u.test(bloque) && sangria(bloques[i + 1] ?? '') > 0)) {
      // También hablan las "_Voces._" que se oyen desde dentro
      partes.push({ tipo: 'personaje', html: formatear(seguido) });
    } else {
      partes.push({ tipo: ACOTACION.test(seguido) ? 'acotacion' : 'parrafo', html: formatear(seguido) });
    }
  });
  return { capitulos };
}

module.exports = { leerTeatro };
