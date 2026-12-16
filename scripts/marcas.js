// =============================================================================
// marcas.js — Piezas comunes para convertir los textos en HTML
//
// Las usan texto.js (prosa), teatro.js y poesia.js.
// =============================================================================

/** Evita que el texto se interprete como etiquetas HTML. */
function escaparHtml(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Formato dentro de un bloque: cursivas y rayas. */
function formatear(texto) {
  return escaparHtml(texto)
    .replace(/=([^=\s][^=]*)=/g, '<em>$1</em>') // otra marca de énfasis, en libros alemanes
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    // El hebreo se escribe de derecha a izquierda
    .replace(/[\u0590-\u05FF]+(\s+[\u0590-\u05FF]+)*/g, '<span lang="he" dir="rtl">$&</span>')
    .replace(/--/g, '—');
}

/** Une las líneas de un párrafo: los cortes del original no significan nada. */
function unirLineas(lineas) {
  return lineas.map((linea) => linea.trim()).join(' ');
}

const sangria = (linea) => linea.length - linea.trimStart().length;

/** Separa el texto en bloques, que van divididos por líneas en blanco. */
function separarBloques(texto) {
  return texto
    .split(/\n[ \t]*\n/)
    .map((bloque) => bloque.split('\n').filter((linea) => linea.trim()).join('\n'))
    .filter(Boolean);
}

/** Sangría más habitual de los versos: la que tienen los que no van sangrados. */
function sangriaHabitual(bloques) {
  const cuenta = new Map();
  for (const linea of bloques.join('\n').split('\n')) {
    const espacios = sangria(linea);
    if (espacios > 0) cuenta.set(espacios, (cuenta.get(espacios) ?? 0) + 1);
  }
  return [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

/**
 * Convierte un bloque de versos. "base" es la sangría normal de la obra.
 *
 * Una sangría pequeña marca el comienzo de una estrofa. Una grande indica que
 * el verso está partido: lo empezó otro personaje, y este lo termina.
 */
function formatearVersos(bloque, base) {
  let enCursiva = false; // true si la cursiva empezó en un verso anterior
  return bloque
    .split('\n')
    .map((linea) => {
      const extra = Math.max(0, sangria(linea) - base);
      // Si una cursiva ocupa varios versos, la cerramos y la abrimos en cada uno
      let marcado = (enCursiva ? '_' : '') + linea.trim();
      enCursiva = (marcado.match(/_/g) ?? []).length % 2 === 1;
      if (enCursiva) marcado += '_';
      const verso = formatear(marcado);
      if (extra === 0) return verso;
      return extra < 6 ? `${' '.repeat(extra)}${verso}` : `<span class="partido" style="--hueco:${extra}">${verso}</span>`;
    })
    .join('\n');
}

// Palabras que conservan la mayúscula al pasar un título a minúsculas
const PROPIOS = [
  'Alonso', 'Alvargonzález', 'Amnón', 'Antoñito', 'Azorín', 'Camborio', 'Castilla', 'Civil', 'Cortés', 'Córdoba',
  'Darío', 'Dios', 'Don', 'Duero', 'España', 'Francisco', 'Gabriel', 'Gasset', 'Giner', 'Granada', 'Guardia', 'Guido',
  'Jiménez', 'José', 'Juan', 'María', 'Mérida', 'Miguel', 'Narciso', 'Olalla', 'Ortega', 'Palacio', 'Pedro', 'Rafael',
  'Ramón', 'Ríos', 'Rubén', 'San', 'Santa', 'Sessa', 'Sevilla', 'Soria', 'Thamár', 'Unamuno', 'Valcarce', 'Xavier',
  // De los libros franceses
  'Amazone', 'Florentin', 'Frantz', 'Galais', 'Gulf', 'Horn', 'Indien', 'Land', 'Lazare', 'Meaulnes', 'Merci', 'Méditerranée', 'Nautilus',
  'Ned', 'Nemo', 'Pacifique', 'Rouge', 'Sargasses', 'Stream', 'Sud', 'Torrès', 'Vanikoro', 'Vigo', 'Wellington',
];

/** "ROMANCE DE LA LUNA, LUNA" → "Romance de la luna, luna" */
function aMinusculas(titulo) {
  const texto = titulo.toLowerCase().replace(/\p{L}+/gu, (palabra) => {
    const propio = PROPIOS.find((nombre) => nombre.toLowerCase() === palabra);
    return propio ?? palabra;
  });
  // Mayúscula al principio y después de un punto
  return texto.replace(/^\P{L}*\p{L}|\. \p{L}/gu, (inicio) => inicio.toUpperCase());
}

/** Indica si un texto va todo en mayúsculas, sin contar lo que esté en cursiva. */
function esMayusculas(texto) {
  const resto = texto.replace(/\(?_[^_]*_\)?/g, '').replace(/ y /g, ' ');
  return /\p{Lu}/u.test(resto) && !/\p{Ll}/u.test(resto);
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
      if (/^(?=[ivxlc]{2})(x[cl]|l?x{0,3})(i[xv]|v?i{0,3})$/.test(palabra)) return palabra.toUpperCase(); // "Louis XVIII"
      const esPrimera = /(^|: )\P{L}*$/u.test(todo.slice(0, posicion));
      return MENORES.has(palabra) && !esPrimera ? palabra : palabra[0].toUpperCase() + palabra.slice(1).replace(/^['’]\p{L}/u, (letra) => (/[dlo]/.test(palabra[0]) ? letra.toUpperCase() : letra));
    });
}

module.exports = {
  escaparHtml, formatear, unirLineas, sangria, separarBloques, sangriaHabitual, formatearVersos, aMinusculas, esMayusculas, tituloIngles,
};
