// =============================================================================
// poesia.js — Lee los libros de poemas y los poemas largos
//
// Lo usa texto.js. Formas que aparecen en los textos de Project Gutenberg:
//   - "1" y, debajo, "ROMANCE DE LA LUNA, LUNA": número y título de un poema
//   - "I - Cantor y Gaucho.": número y título de un canto
//   - "Carta del Autor a...": texto en prosa antes del poema
//   - "XIV" y "CANTE HONDO", centrados: número y título de un poema (Machado)
//   - "## Veleta": título señalado a mano en colecciones/recortes.json (Libro de poemas)
//   - "#: II | Adiós": número y título señalados a mano, que pueden faltar (Rosalía de Castro)
//   - Estrofas con un número en la primera línea (Martín Fierro)
//   - "•" o una línea en blanco entre estrofas
// =============================================================================

const { formatear, unirLineas, sangria, separarBloques, sangriaHabitual, formatearVersos, aMinusculas, esMayusculas } = require('./marcas.js');

const CANTO = /^([IVXL]+)(?: -|\.) (.+?)\.?$/;

/** Palabras de un título, para comparar dos versiones ("D. PEDRO" y "DON PEDRO"). */
const palabrasDe = (titulo) => titulo.toLowerCase().replace(/\bd\./g, 'don').match(/\p{L}+/gu) ?? [];

/**
 * Parte un párrafo en prosa que termina con una firma muy a la derecha,
 * como el final de una carta.
 */
function leerProsa(bloque) {
  const partes = [];
  for (const linea of bloque.split('\n')) {
    const tipo = sangria(linea) >= 20 ? 'firma' : 'parrafo';
    if (partes.at(-1)?.tipo !== tipo) partes.push({ tipo, lineas: [] });
    partes.at(-1).lineas.push(linea);
  }
  return partes.map(({ tipo, lineas }) => ({
    tipo,
    html: tipo === 'firma' ? lineas.map((linea) => formatear(linea.trim())).join('<br>') : formatear(unirLineas(lineas)),
  }));
}

/** Títulos centrados: todas las líneas en mayúsculas y muy a la derecha. */
const esTituloCentrado = (bloque = '') => esMayusculas(bloque) && bloque.split('\n').every((linea) => sangria(linea) >= 13);

const ROMANO = /^[IVXLC]+$/;

/** "XIV" → 14 */
function leerRomano(romano) {
  const valores = [...romano].map((letra) => ({ I: 1, V: 5, X: 10, L: 50, C: 100 })[letra]);
  return valores.reduce((suma, valor, i) => suma + (valor < valores[i + 1] ? -valor : valor), 0);
}

/**
 * Lee un título centrado. Los poemas del libro llevan números seguidos (I, II...
 * CLII), pero algunos tienen partes que también van numeradas: solo es un poema
 * nuevo si el número es el que toca.
 */
function leerTituloCentrado(bloque, siguiente, capitulos, numeroEsperado) {
  const [primera, ...resto] = bloque.split('\n').map((linea) => linea.trim());
  const { partes } = capitulos.at(-1);
  if (ROMANO.test(primera)) {
    const titulo = resto.length > 0 ? aMinusculas(resto.join(' ')) : null;
    if (leerRomano(primera) === numeroEsperado) {
      capitulos.push({ numero: primera, nombre: titulo, partes: [] });
      return true;
    }
    partes.push({ tipo: 'subtitulo', html: formatear([primera, titulo].filter(Boolean).join('. ')) });
    return false;
  }
  const titulo = aMinusculas([primera, ...resto].join(' '));
  // Si detrás viene otro poema u otro título, es el nombre de una sección del libro
  const numeroDetras = siguiente?.trim().split('\n')[0];
  const abreSeccion = esTituloCentrado(siguiente) && (!ROMANO.test(numeroDetras) || leerRomano(numeroDetras) === numeroEsperado);
  if (abreSeccion) capitulos.push({ numero: null, nombre: titulo, partes: [] });
  else partes.push({ tipo: 'subtitulo', html: formatear(titulo) });
  return false;
}

/** Devuelve los capítulos (poemas o cantos) con sus partes, que texto.js pasa a HTML. */
function leerPoesia(texto) {
  // Algún número de estrofa viene pegado a la estrofa anterior: lo separamos
  const bloques = separarBloques(texto.replace(/([^\n])\n(\d+)\n/g, '$1\n\n$2\n'));
  const base = sangriaHabitual(bloques);
  const capitulos = [{ numero: null, nombre: null, partes: [] }];
  let poemasCentrados = 0;
  const conTitulosMarcados = bloques.some((bloque) => bloque.startsWith('## '));

  for (let i = 0; i < bloques.length; i++) {
    const bloque = bloques[i];
    const { nombre, partes } = capitulos.at(-1);
    const seguido = unirLineas(bloque.split('\n'));
    const canto = bloque.match(CANTO);
    const estrofa = bloque.match(/^(\d+)\n([\s\S]+)$/);

    if (bloque.startsWith('## ')) {
      capitulos.push({ numero: null, nombre: bloque.slice(3), partes: [] });
      continue;
    }
    if (conTitulosMarcados && !ROMANO.test(bloque)) {
      // Tras el título van la fecha y la dedicatoria, sin sangría; lo demás son versos
      const esCabecera = sangria(bloque) === 0 && partes.length < 2 && !partes.some(({ tipo }) => tipo === 'verso') && /^A .+\.$|\d{4}( \(.+\))?$/.test(bloque);
      if (esCabecera) partes.push({ tipo: 'dedicatoria', html: formatear(seguido) });
      else if (sangria(bloque) >= 8 && esMayusculas(bloque)) partes.push({ tipo: 'personaje', html: formatear(bloque.trim()) });
      // Prosa del autor antes de los poemas: líneas largas sin sangría
      else if (sangria(bloque) === 0 && bloque.includes('\n') && bloque.split('\n')[0].length > 60) partes.push(...leerProsa(bloque));
      else partes.push({ tipo: 'verso', html: formatearVersos(bloque, base) });
      continue;
    }

    const trasTitulo = partes.length === 0 || partes.at(-1).tipo === 'subtitulo';
    if (esTituloCentrado(bloque)) {
      if (leerTituloCentrado(bloque, bloques[i + 1], capitulos, poemasCentrados + 1)) poemasCentrados++;
    } else if (poemasCentrados > 0 && trasTitulo && sangria(bloque) !== base && /^(A|Al|Para|Por) [^\n]*\.$/.test(bloque.trim())) {
      partes.push({ tipo: 'dedicatoria', html: formatear(seguido) });
    } else if (poemasCentrados > 0 && bloque.split('\n').every((linea) => sangria(linea) >= 22)) {
      partes.push({ tipo: 'firma', html: bloque.split('\n').map((linea) => formatear(linea.trim())).join('<br>') });
    } else if (/^\d+$/.test(bloque)) {
      // El título es el bloque siguiente
      const titulo = unirLineas(bloques[++i].split('\n')).replace(/ (ROMANCE CON)/, '. $1');
      capitulos.push({ numero: bloque, nombre: aMinusculas(titulo), partes: [] });
    } else if (canto && !bloque.includes('\n')) {
      capitulos.push({ numero: canto[1], nombre: canto[2], partes: [] });
    } else if (estrofa) {
      partes.push({ tipo: 'verso', html: `<span class="estrofa">${estrofa[1]}</span>${formatearVersos(estrofa[2], 0)}` });
    } else if (bloque.trim() === '•') {
      partes.push({ tipo: 'separador' });
    } else if (sangria(bloque) > 0 && !bloque.trim().startsWith('_')) {
      partes.push({ tipo: 'verso', html: formatearVersos(bloque, base) });
    } else if (/^\s*_(A|Para) /.test(bloque)) {
      partes.push({ tipo: 'dedicatoria', html: formatear(seguido) });
    } else if (esMayusculas(bloque)) {
      const empiezaPoema = /^\d+$/.test(bloques[i + 1] ?? '');
      const anterior = partes.at(-1);
      if (empiezaPoema) {
        // Título que agrupa varios poemas: "TRES ROMANCES HISTÓRICOS"
        capitulos.push({ numero: null, nombre: aMinusculas(bloque), partes: [] });
      } else if (nombre && !partes.some(({ tipo }) => tipo === 'verso') && palabrasDe(bloque).every((palabra) => palabrasDe(nombre).includes(palabra))) {
        // El libro repite el título tras la dedicatoria: no lo mostramos dos veces
      } else if (anterior?.tipo === 'subtitulo' && /^[IVX]+$/.test(anterior.html)) {
        anterior.html += `. ${formatear(aMinusculas(bloque))}`;
      } else {
        partes.push({ tipo: 'subtitulo', html: /^[IVX]+$/.test(bloque) ? bloque : formatear(aMinusculas(bloque)) });
      }
    } else if (capitulos.length === 1) {
      // El primer bloque en prosa es el título de la carta
      capitulos.push({ numero: null, nombre: seguido, partes: [] });
    } else {
      partes.push(...leerProsa(bloque));
    }
  }
  // Un poema sin título se nombra en el índice por su primer verso
  for (const capitulo of capitulos.filter(({ numero, nombre }) => numero && !nombre)) {
    const verso = capitulo.partes.find(({ tipo }) => tipo === 'verso')?.html ?? '';
    capitulo.entrada = verso.trim().split('\n')[0].replace(/<[^>]+>/g, '').replace(/(?<!\.)[.,;:]$/, '');
  }
  return { capitulos, notas: [] };
}

/**
 * Libros con todos los poemas señalados en recortes.json ("#: II | Adiós" y "### " en sus
 * partes). Lo que lleva sangría son versos, y lo demás, prosa. Los poemas sin título se
 * nombran en el índice por su primer verso.
 */
function leerPoemasSenalados(texto) {
  const bloques = separarBloques(texto);
  const base = sangriaHabitual(bloques);
  const capitulos = [{ numero: null, nombre: null, partes: [] }];
  for (const bloque of bloques) {
    const { partes } = capitulos.at(-1);
    const poema = bloque.trim().match(/^#: ?([^|\n]*)\|([^|\n]*)$/);
    const lineas = bloque.split('\n');
    if (poema) capitulos.push({ numero: poema[1].trim() || null, nombre: poema[2].trim() || null, partes: [] });
    else if (bloque.startsWith('### ')) partes.push({ tipo: 'subtitulo', html: formatear(bloque.slice(4)) });
    else if (/^[\s*—]+$/.test(bloque)) partes.push({ tipo: 'separador' });
    else if (/^[\s.·]+$/.test(bloque)) partes.push({ tipo: 'centrado', html: bloque.trim().split('\n')[0] });
    else if (bloque.startsWith('> ')) partes.push({ tipo: 'dedicatoria', html: formatear(unirLineas(lineas.map((linea) => linea.replace(/^> /, '')))) });
    else if (lineas.every((linea) => sangria(linea) >= 40)) partes.push({ tipo: 'firma', html: lineas.map((linea) => formatear(linea.trim())).join('<br>') });
    else if (sangria(bloque) === 0) partes.push({ tipo: 'parrafo', html: formatear(unirLineas(lineas)) });
    else partes.push({ tipo: 'verso', html: formatearVersos(bloque, base) });
  }
  for (const capitulo of capitulos.filter(({ nombre, partes }) => !nombre && partes.length > 0)) {
    const verso = capitulo.partes.find(({ tipo }) => tipo === 'verso')?.html ?? '';
    capitulo.entrada = verso.trim().split('\n')[0].replace(/<[^>]+>/g, '').replace(/(?<!\.)[.,;:]$/, '');
  }
  return { capitulos, notas: [] };
}

module.exports = { leerPoesia, leerPoemasSenalados };
