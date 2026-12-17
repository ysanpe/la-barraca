// =============================================================================
// libros.js — El formato único en el que guardamos todos los libros
//
// Cada libro tiene dos archivos:
//   - datos/originales/<id>.txt.gz: el archivo tal como se descargó, comprimido
//   - datos/libros/<id>.<idioma>.json: el libro en nuestro formato, igual para
//     novela, teatro y poesía. Está explicado en datos/LEEME.md
//
// Uso:  node scripts/libros.js   (vuelve a crear los JSON a partir de los originales)
//
// No necesita internet. Hay que ejecutarlo al cambiar colecciones/recortes.json o
// la forma de leer los textos (texto.js, teatro.js, poesia.js). Los párrafos
// conservan su número, para no perder el punto de lectura de nadie.
// =============================================================================

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { aplicarRecortes, leerRecortes, limpiarTexto } = require('./limpiar.js');
const { escaparHtml } = require('./marcas.js');
const { convertirTexto } = require('./texto.js');
const { htmlATexto } = require('./wikisource.js');

const DATOS = path.join(__dirname, '..', 'datos');
const RUTA_ORIGENES = path.join(DATOS, 'originales', 'origenes.json');

/** Versión del formato. Solo cambia si un programa antiguo ya no podría leerlo. */
const VERSION = 1;

// Tipos de bloque que llevan número, porque son texto de la obra
const PARRAFOS = new Set([
  'parrafo', 'cita', 'verso', 'firma', 'centrado', 'dedicatoria', 'personaje', 'acotacion', 'presentes',
]);
// Los demás: títulos dentro de un capítulo, separación entre escenas, lista de personajes y dibujos con letras
const OTROS = new Set(['subtitulo', 'separador', 'reparto', 'esquema']);

// -----------------------------------------------------------------------------
// Originales
// -----------------------------------------------------------------------------

const huella = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

/**
 * "53207#macbeth" es una de las obras que hay en el original 53207. Cada una tiene sus
 * propios recortes, pero el archivo es el mismo.
 */
const numeroOriginal = (id) => String(id).split('#')[0];

const esDeWikisource = (id) => String(id).startsWith('wikisource-');

/** Los originales de Project Gutenberg son texto plano, y los de Wikisource, HTML. */
function rutaOriginal(id) {
  return path.join(DATOS, 'originales', `${numeroOriginal(id)}.${esDeWikisource(id) ? 'html' : 'txt'}.gz`);
}

/** De dónde y cuándo se descargó cada original: { "1342": { enlace, descargado, sha256 } } */
function leerOrigenes() {
  return fs.existsSync(RUTA_ORIGENES) ? JSON.parse(fs.readFileSync(RUTA_ORIGENES, 'utf-8')) : {};
}

/** Guarda un original sin cambiar nada. Si ya lo teníamos, no lo sustituye. */
function guardarOriginal(id, bytes, descargado = new Date().toISOString().slice(0, 10), enlace = `https://www.gutenberg.org/ebooks/${numeroOriginal(id)}`) {
  const ruta = rutaOriginal(id);
  if (fs.existsSync(ruta)) return;
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, zlib.gzipSync(bytes, { level: 9 }));
  const origenes = leerOrigenes();
  origenes[numeroOriginal(id)] = { enlace, descargado, sha256: huella(bytes) };
  fs.writeFileSync(RUTA_ORIGENES, JSON.stringify(origenes, null, 2) + '\n', 'utf-8');
}

/** Lee un original: su texto y su huella, para saber si el archivo se ha estropeado. Si no está, null. */
function leerOriginal(id) {
  const ruta = rutaOriginal(id);
  if (!fs.existsSync(ruta)) return null;
  const bytes = zlib.gunzipSync(fs.readFileSync(ruta));
  return { texto: bytes.toString('utf-8'), sha256: huella(bytes) };
}

/** Texto de una obra listo para convertir: sin licencia y con sus correcciones. */
function leerTextoLimpio(id) {
  const original = leerOriginal(id);
  if (!original) throw new Error(`falta el original, ${path.relative(path.dirname(DATOS), rutaOriginal(id))}`);
  const recortes = leerRecortes()[id];
  const conPaginas = recortes?.some((recorte) => recorte.paginas);
  return aplicarRecortes(esDeWikisource(id) ? htmlATexto(original.texto, conPaginas) : limpiarTexto(original.texto), recortes);
}

// -----------------------------------------------------------------------------
// De los capítulos de texto.js a nuestro formato
// -----------------------------------------------------------------------------

/** Pasa el HTML de un bloque a texto normal: cursivas _así_, saltos de línea y nada más. */
function quitarHtml(html) {
  return html
    .replace(/<span class="partido" style="--hueco:(\d+)">(.*?)<\/span>/g, (_, hueco, verso) => ' '.repeat(hueco) + verso)
    .replace(/<\/?em>/g, '_')
    .replace(/<br>/g, '\n')
    .replace(/<\/?span[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

function leerBloque({ tipo, html }) {
  if (tipo === 'separador') return { tipo };
  if (tipo === 'html') {
    const personas = [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, persona]) => quitarHtml(persona));
    if (personas.length > 0) return { tipo: 'reparto', personas };
    return { tipo: 'esquema', texto: quitarHtml(html.replace(/<\/?pre[^>]*>/g, '')) };
  }
  const [, nombre, dicho] = html.match(/^<span class="nombre">(.*?)<\/span> ([\s\S]*)$/) ?? [];
  if (nombre) return { tipo, nombre: quitarHtml(nombre), texto: quitarHtml(dicho) };
  const [, estrofa, versos] = html.match(/^<span class="estrofa">(\d+)<\/span>([\s\S]*)$/) ?? [];
  if (estrofa) return { tipo, estrofa: Number(estrofa), texto: quitarHtml(versos) };
  return { tipo, texto: quitarHtml(html) };
}

const contenidoDe = ({ nombre = '', texto }) => `${nombre} ${texto}`;

/**
 * Busca qué párrafos siguen siendo los mismos que en la versión anterior del libro.
 * Devuelve, para cada párrafo nuevo, la posición del antiguo (o undefined).
 */
function emparejar(nuevos, antiguos) {
  const parejas = [];
  let inicio = 0;
  while (inicio < nuevos.length && inicio < antiguos.length && nuevos[inicio] === antiguos[inicio]) parejas[inicio] = inicio++;
  let finNuevo = nuevos.length;
  let finAntiguo = antiguos.length;
  while (finNuevo > inicio && finAntiguo > inicio && nuevos[finNuevo - 1] === antiguos[finAntiguo - 1]) parejas[--finNuevo] = --finAntiguo;

  // Lo que queda en medio: la serie más larga de párrafos iguales, en el mismo orden
  const alto = finNuevo - inicio;
  const ancho = finAntiguo - inicio;
  const largo = Array.from({ length: alto + 1 }, () => new Uint16Array(ancho + 1));
  for (let i = alto - 1; i >= 0; i--) {
    for (let j = ancho - 1; j >= 0; j--) {
      const iguales = nuevos[inicio + i] === antiguos[inicio + j];
      largo[i][j] = iguales ? largo[i + 1][j + 1] + 1 : Math.max(largo[i + 1][j], largo[i][j + 1]);
    }
  }
  const empiezanIgual = (a, b) => a.slice(0, 25) === b.slice(0, 25);
  for (let i = 0, j = 0; i < alto && j < ancho; ) {
    const [nuevo, antiguo] = [nuevos[inicio + i], antiguos[inicio + j]];
    if (nuevo === antiguo) parejas[inicio + i++] = inicio + j++;
    // Un párrafo corregido empieza casi siempre igual: es el mismo
    else if (largo[i][j] === largo[i + 1][j + 1] && empiezanIgual(nuevo, antiguo)) parejas[inicio + i++] = inicio + j++;
    else if (largo[i + 1][j] > largo[i][j + 1]) i++;
    else j++;
  }
  return parejas;
}

/**
 * Pone a cada párrafo su número ("p-1", "p-2"...). Los que ya existían conservan
 * el suyo, y los nuevos reciben uno que no se haya usado nunca.
 */
function numerarParrafos(capitulos, anterior) {
  const parrafos = capitulos.flatMap(({ bloques }) => bloques).filter(({ tipo }) => PARRAFOS.has(tipo));
  const antiguos = (anterior?.capitulos ?? []).flatMap(({ bloques }) => bloques).filter(({ id }) => id);
  const parejas = emparejar(parrafos.map(contenidoDe), antiguos.map(contenidoDe));
  let ultimo = anterior?.ultimoParrafo ?? 0;
  parrafos.forEach((parrafo, i) => {
    parrafo.id = antiguos[parejas[i]]?.id ?? `p-${++ultimo}`;
  });
  return ultimo;
}

/**
 * Crea un libro en nuestro formato.
 *
 * @param {object} obra - La obra, como está en el catálogo
 * @param {string} texto - Su texto, ya limpio
 * @param {object} [anterior] - El mismo libro, si ya existía: conserva sus números de párrafo
 * @param {object} [origen] - De dónde y cuándo se descargó (ver leerOrigenes)
 */
function crearLibro(obra, texto, anterior, origen = {}) {
  const formato = obra.formato ?? 'prosa';
  const convertido = convertirTexto(texto, formato);
  const capitulos = convertido.capitulos.map(({ numero, nombre, entrada, partes }) => ({
    numero,
    titulo: nombre,
    // Un poema sin título se reconoce por su primer verso
    ...(entrada && { primerVerso: quitarHtml(entrada) }),
    bloques: partes.map(leerBloque),
  }));
  const ultimoParrafo = numerarParrafos(capitulos, anterior);
  return {
    version: VERSION,
    obra: obra.id,
    idioma: obra.idiomas[0],
    titulo: obra.titulo,
    autores: obra.autores.map(({ nombre }) => nombre),
    traductor: obra.traductor ?? null,
    formato,
    fuente: { nombre: nombreFuente(obra.fuente), enlace: obra.fuente, ...(origen.descargado && { descargado: origen.descargado }) },
    ultimoParrafo,
    capitulos,
    notas: convertido.notas.map(quitarHtml),
  };
}

// -----------------------------------------------------------------------------
// Comprobar, leer y guardar
// -----------------------------------------------------------------------------

/** Comprueba que un libro cumple el formato. Devuelve la lista de problemas. */
function validarLibro(libro) {
  const problemas = [];
  const exigir = (condicion, problema) => condicion || problemas.push(problema);
  const esTexto = (valor) => typeof valor === 'string' && valor.trim() !== '';
  const esTextoONull = (valor) => valor === null || esTexto(valor);
  const marcasBien = (texto) => (texto.match(/_/g) ?? []).length % 2 === 0 && !/<\/?(em|span|br|p)\b/.test(texto);

  exigir(libro.version === VERSION, `versión desconocida: ${libro.version}`);
  exigir(Number.isInteger(libro.obra), 'falta el número de la obra');
  exigir(/^[a-z]{2,3}$/.test(libro.idioma), `idioma no válido: ${libro.idioma}`);
  exigir(esTexto(libro.titulo), 'falta el título');
  exigir(['prosa', 'teatro', 'poesia'].includes(libro.formato), `formato desconocido: ${libro.formato}`);
  exigir(esTextoONull(libro.traductor), 'traductor no válido');
  exigir(esTexto(libro.fuente?.nombre) && esTexto(libro.fuente?.enlace), 'falta la fuente');
  exigir(Array.isArray(libro.notas) && libro.notas.every((nota) => esTexto(nota) && marcasBien(nota)), 'notas no válidas');
  exigir(libro.capitulos?.length > 0, 'no tiene capítulos');

  const vistos = new Set();
  (libro.capitulos ?? []).forEach((capitulo, i) => {
    exigir(esTextoONull(capitulo.numero) && esTextoONull(capitulo.titulo), `capítulo ${i + 1}: número o título no válidos`);
    for (const bloque of capitulo.bloques) {
      const { tipo, id, texto } = bloque;
      const donde = `capítulo ${i + 1}, ${id ?? tipo}`;
      if (PARRAFOS.has(tipo)) {
        exigir(/^p-\d+$/.test(id) && !vistos.has(id), `${donde}: número de párrafo repetido o no válido`);
        exigir(Number(id?.slice(2)) <= libro.ultimoParrafo, `${donde}: es mayor que ultimoParrafo`);
        vistos.add(id);
      } else exigir(OTROS.has(tipo), `${donde}: tipo de bloque desconocido`);
      if (tipo === 'reparto') exigir(bloque.personas.length > 0 && bloque.personas.every(esTexto), `${donde}: reparto vacío`);
      else if (tipo !== 'separador') exigir(esTexto(texto) && (tipo === 'esquema' || marcasBien(texto)), `${donde}: texto vacío o con marcas sin cerrar`);
    }
  });
  exigir(vistos.size > 0, 'no tiene ningún párrafo');
  return problemas;
}

const rutaLibro = (id, idioma) => path.join(DATOS, 'libros', `${id}.${idioma}.json`);

/** Lee un libro guardado, o null si no lo tenemos. */
function leerLibro(id, idioma) {
  const ruta = rutaLibro(id, idioma);
  return fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, 'utf-8')) : null;
}

/** Pasa un libro a JSON con un bloque por línea: así se ve bien qué cambia en cada corrección. */
function escribirJson({ capitulos, notas, ...datos }) {
  const lista = (elementos, margen) => (elementos.length === 0 ? '[]' : `[\n${elementos.map((e) => margen + '  ' + e).join(',\n')}\n${margen}]`);
  const enJson = capitulos.map(({ bloques, ...capitulo }) => {
    const cabecera = JSON.stringify(capitulo).slice(0, -1);
    return `${cabecera},"bloques":${lista(bloques.map((bloque) => JSON.stringify(bloque)), '    ')}}`;
  });
  return `${JSON.stringify(datos, null, 2).slice(0, -2)},\n  "capitulos": ${lista(enJson, '  ')},\n  "notas": ${lista(notas.map((nota) => JSON.stringify(nota)), '  ')}\n}\n`;
}

/** Guarda un libro, si cumple el formato. Si no, se detiene sin escribir nada. */
function guardarLibro(libro) {
  const problemas = validarLibro(libro);
  if (problemas.length > 0) throw new Error(`el libro ${libro.obra} no cumple el formato: ${problemas.slice(0, 5).join('; ')}`);
  fs.mkdirSync(path.join(DATOS, 'libros'), { recursive: true });
  fs.writeFileSync(rutaLibro(libro.obra, libro.idioma), escribirJson(libro), 'utf-8');
}

/**
 * Ediciones de una obra: la original y sus traducciones. Cada una tiene la misma forma que
 * una obra del catálogo, con su idioma, su título y, si es una traducción, su traductor.
 * "textos" son los números de los originales, porque una edición puede tener varios tomos.
 */
function edicionesDe(obra) {
  const { traducciones = [], ...original } = obra;
  return [
    { ...original, textos: obra.textos ?? [obra.id] },
    ...traducciones.map(({ idioma, traductor, ...traduccion }) => ({
      ...original,
      ...traduccion,
      idiomas: [idioma],
      traductor: traductor.nombre,
    })),
  ];
}

/** Nombre de la web de la que viene un texto, según su enlace. */
function nombreFuente(enlace) {
  return /wikisource\.org/.test(enlace) ? 'Wikisource' : 'Project Gutenberg';
}

/** Junta los tomos de una obra. Si cada uno numera sus notas desde 1, las numera seguidas. */
function juntarTomos(tomos) {
  let anteriores = 0;
  return tomos
    .map((tomo) => {
      const numeros = [...tomo.matchAll(/^ {0,8}\[(\d+)\] /gm)].map(([, numero]) => Number(numero));
      const seguido = anteriores === 0 ? tomo : tomo.replace(/\[(\d+)\]/g, (todo, numero) => (numeros.includes(Number(numero)) ? `[${Number(numero) + anteriores}]` : todo));
      anteriores += Math.max(0, ...numeros);
      return seguido;
    })
    .join('\n\n');
}

/** Convierte una edición (ver edicionesDe) a partir de su original. */
function convertirObra(edicion) {
  const textos = edicion.textos ?? [edicion.id];
  return crearLibro(edicion, juntarTomos(textos.map(leerTextoLimpio)), leerLibro(edicion.id, edicion.idiomas[0]), leerOrigenes()[numeroOriginal(textos[0])]);
}

// -----------------------------------------------------------------------------
// De nuestro formato a HTML, para el lector
// -----------------------------------------------------------------------------

/** Cursivas y hebreo, que se escribe de derecha a izquierda. */
function pintarTexto(texto) {
  return escaparHtml(texto)
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/[\u0590-\u05FF]+(\s+[\u0590-\u05FF]+)*/g, '<span lang="he" dir="rtl">$&</span>');
}

/** En el teatro y la poesía, una sangría grande es un verso partido entre dos personajes. */
function pintarVersos(texto, formato) {
  if (formato === 'prosa') return pintarTexto(texto);
  return texto
    .split('\n')
    .map((linea) => {
      const hueco = linea.length - linea.trimStart().length;
      return hueco < 6 ? pintarTexto(linea) : `<span class="partido" style="--hueco:${hueco}">${pintarTexto(linea.trimStart())}</span>`;
    })
    .join('\n');
}

/**
 * En el teatro, dos estrofas seguidas de un poema o una canción se separan bien. No cuentan
 * las réplicas cortas ni los versos partidos, donde el diálogo debe seguir junto.
 */
function esOtraEstrofa(bloque, anterior, formato) {
  const esEstrofa = (b) => b?.tipo === 'verso' && b.texto.split('\n').length > 2;
  return formato === 'teatro' && esEstrofa(anterior) && esEstrofa(bloque) && !/^( {6}|[_([])/.test(bloque.texto);
}

function pintarBloque(bloque, anterior, formato) {
  const { tipo, id, nombre, estrofa, texto, personas } = bloque;
  if (tipo === 'separador') return '<hr>';
  if (tipo === 'subtitulo') return `<h3>${pintarTexto(texto)}</h3>`;
  if (tipo === 'esquema') return `<pre tabindex="0">${escaparHtml(texto)}</pre>`;
  if (tipo === 'reparto') return `<ul class="reparto">${personas.map((persona) => `<li>${pintarTexto(persona)}</li>`).join('')}</ul>`;
  let html = tipo === 'verso' ? pintarVersos(texto, formato) : pintarTexto(texto).replace(/\n/g, '<br>');
  if (nombre) html = `<span class="nombre">${pintarTexto(nombre)}</span> ${html}`;
  if (estrofa) html = `<span class="estrofa">${estrofa}</span>${html}`;
  const clase = esOtraEstrofa(bloque, anterior, formato) ? `${tipo} otra-estrofa` : tipo;
  return `<p id="${id}"${tipo === 'parrafo' ? '' : ` class="${clase}"`}>${html}</p>`;
}

/** HTML de cada capítulo y de las notas. */
function pintarLibro({ capitulos, notas, formato }) {
  return {
    capitulos: capitulos.map(({ bloques, ...capitulo }) => ({ ...capitulo, html: bloques.map((bloque, i) => pintarBloque(bloque, bloques[i - 1], formato)).join('\n') })),
    notas: notas.map(pintarTexto),
  };
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

function main() {
  const { obras } = JSON.parse(fs.readFileSync(path.join(DATOS, 'catalogo.json'), 'utf-8'));
  const ediciones = obras.flatMap(edicionesDe);
  let cambiados = 0;
  for (const obra of ediciones) {
    const antes = JSON.stringify(leerLibro(obra.id, obra.idiomas[0]));
    const libro = convertirObra(obra);
    if (JSON.stringify(libro) === antes) continue;
    guardarLibro(libro);
    cambiados++;
    console.log(`✓ ${obra.titulo} (${obra.id}, ${obra.idiomas[0]})`);
  }
  console.log(`${ediciones.length} libros revisados; ${cambiados} han cambiado.`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`✗ No se han podido convertir los libros: ${error.message}`);
    process.exit(1);
  }
}

module.exports = {
  convertirObra, crearLibro, edicionesDe, emparejar, juntarTomos, guardarLibro, guardarOriginal, leerLibro, leerOrigenes, leerOriginal, leerTextoLimpio,
  nombreFuente, numeroOriginal, pintarLibro, rutaLibro, validarLibro,
};
