// =============================================================================
// importar.js — Importa obras de Project Gutenberg para "La Barraca"
//
// Qué hace:
//   1. Lee las colecciones (listas de IDs) de la carpeta colecciones/
//   2. Pide los metadatos de esas obras a la API de Gutendex
//      (plan B, si Gutendex no responde: el catálogo CSV de gutenberg.org)
//   3. Descarga el texto plano de cada obra (si no lo tenemos ya)
//   4. Quita la cabecera y el pie de licencia de Project Gutenberg
//      y los textos ajenos al autor (ver colecciones/recortes.json)
//   5. Guarda cada texto en datos/libros/<id>.txt
//   6. Genera datos/catalogo.json con los metadatos de todas las obras
//
// Solo se importan obras originales: las traducciones se omiten, porque el
// traductor tiene sus propios derechos de autor.
//
// Después de importar, ejecuta "node scripts/derechos.js" para calcular los derechos
// y "node scripts/portadas.js" para crear las portadas.
//
// Uso:  node scripts/importar.js
// Requisitos: Node.js 18 o superior (trae fetch integrado). Sin dependencias.
// =============================================================================

// Módulos que vienen con Node.js (no hace falta instalar nada)
const fs = require('node:fs');
const path = require('node:path');

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------

// Carpeta raíz del proyecto: la carpeta padre de "scripts/".
// Así el script funciona igual lo ejecutes desde donde lo ejecutes.
const RAIZ = path.join(__dirname, '..');

const CARPETA_COLECCIONES = path.join(RAIZ, 'colecciones');
const RUTA_RECORTES = path.join(CARPETA_COLECCIONES, 'recortes.json');
const CARPETA_LIBROS = path.join(RAIZ, 'datos', 'libros');
const RUTA_CATALOGO = path.join(RAIZ, 'datos', 'catalogo.json');

const API_GUTENDEX = 'https://gutendex.com/books/';

// Plan B: si Gutendex falla, usamos la web oficial de Project Gutenberg
const WEB_GUTENBERG = 'https://www.gutenberg.org';
const URL_CATALOGO_CSV = `${WEB_GUTENBERG}/cache/epub/feeds/pg_catalog.csv`;

const ESPERA_ENTRE_DESCARGAS_MS = 2000; // 2 segundos entre descargas de libros
const MAX_REINTENTOS = 3; // reintentos extra si una petición falla
const ESPERA_BASE_REINTENTO_MS = 3000; // 3 s, 6 s, 9 s... (crece en cada reintento)
const TIEMPO_MAXIMO_MS = 60_000; // si una petición tarda más, la damos por fallida
const TIEMPO_MAXIMO_CSV_MS = 300_000; // el catálogo CSV pesa unos 20 MB: le damos 5 minutos

// -----------------------------------------------------------------------------
// Utilidades
// -----------------------------------------------------------------------------

/** Devuelve una promesa que se resuelve pasados `ms` milisegundos. */
function esperar(ms) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

/**
 * Hace una petición HTTP con fetch y reintenta si falla.
 *
 * Reintenta cuando:
 *   - hay un error de red (sin conexión, DNS, tiempo agotado...)
 *   - el servidor responde 429 (demasiadas peticiones) o un error 5xx (p. ej. 503)
 * No reintenta los errores 4xx (p. ej. 404), porque repetir no los arregla.
 *
 * @param {string} url - Dirección a pedir
 * @param {string} descripcion - Texto para los mensajes (p. ej. "metadatos")
 * @param {number} [tiempoMaximo] - Milisegundos antes de dar la petición por fallida
 * @returns {Promise<Response>} La respuesta, si fue correcta
 */
async function pedirConReintentos(url, descripcion, tiempoMaximo = TIEMPO_MAXIMO_MS) {
  const totalIntentos = 1 + MAX_REINTENTOS;

  for (let intento = 1; intento <= totalIntentos; intento++) {
    let motivo; // por qué ha fallado este intento (para el mensaje)

    try {
      const respuesta = await fetch(url, {
        // Nos identificamos de forma genérica: es una buena práctica
        headers: { 'User-Agent': 'LaBarraca-importador/1.0' },
        // Si se agota el tiempo sin respuesta, lo damos por fallido
        signal: AbortSignal.timeout(tiempoMaximo),
      });

      if (respuesta.ok) {
        return respuesta; // ¡Todo bien!
      }

      const esReintentable = respuesta.status === 429 || respuesta.status >= 500;
      if (!esReintentable) {
        // Error definitivo (404, 400...): no tiene sentido insistir
        throw new Error(`El servidor respondió ${respuesta.status} ${respuesta.statusText} al pedir ${descripcion}.`);
      }
      motivo = `error ${respuesta.status} ${respuesta.statusText}`.trim();
    } catch (error) {
      // Si es el error definitivo que lanzamos arriba, lo dejamos pasar
      if (error.message.startsWith('El servidor respondió')) throw error;
      motivo = `fallo de red (${error.cause?.code || error.name || error.message})`;
    }

    if (intento < totalIntentos) {
      const espera = ESPERA_BASE_REINTENTO_MS * intento;
      console.warn(
        `   ⚠ No se pudo obtener ${descripcion}: ${motivo}. ` +
          `Reintento ${intento} de ${MAX_REINTENTOS} en ${espera / 1000} s...`
      );
      await esperar(espera);
    } else {
      throw new Error(
        `No se pudo obtener ${descripcion} tras ${totalIntentos} intentos (último: ${motivo}). ` +
          'Puede que el servidor esté caído; prueba de nuevo más tarde.'
      );
    }
  }
}

// -----------------------------------------------------------------------------
// Paso 1: leer las colecciones
// -----------------------------------------------------------------------------

/** Lee todas las colecciones, por orden alfabético de archivo. */
function leerColecciones() {
  return fs
    .readdirSync(CARPETA_COLECCIONES)
    .filter((archivo) => archivo.endsWith('.json') && archivo !== path.basename(RUTA_RECORTES))
    .sort()
    .map((archivo) => {
      const coleccion = JSON.parse(fs.readFileSync(path.join(CARPETA_COLECCIONES, archivo), 'utf-8'));
      if (!Array.isArray(coleccion.ids) || coleccion.ids.length === 0) {
        throw new Error(`La colección ${archivo} no tiene una lista "ids" válida.`);
      }
      return coleccion;
    });
}

/**
 * Junta las colecciones en un Map: id → ajustes de esa obra.
 *
 * Los ajustes se escriben en el archivo de la colección, en "ajustes":
 *   - titulo: si el de Gutenberg no sirve (p. ej. si sacamos una obra de un tomo)
 *   - formato: "prosa" (si no se indica), "teatro" o "poesia"
 * Aquí añadimos "tematicas": los nombres de las colecciones donde está la obra.
 */
function reunirObras(colecciones) {
  const obras = new Map();
  for (const { nombre, ids, ajustes = {} } of colecciones) {
    for (const id of ids) {
      const { tematicas = [], ...resto } = obras.get(id) ?? {};
      obras.set(id, { ...resto, ...ajustes[id], tematicas: [...tematicas, nombre] });
    }
  }
  return obras;
}

// -----------------------------------------------------------------------------
// Paso 2: pedir metadatos a Gutendex
// -----------------------------------------------------------------------------

/**
 * Pide los metadatos de todos los IDs. Gutendex devuelve los resultados en
 * páginas (de 32 en 32); si hubiera más, seguimos el enlace "next".
 */
async function obtenerMetadatos(ids) {
  const libros = [];
  let url = `${API_GUTENDEX}?ids=${ids.join(',')}`;

  while (url) {
    const respuesta = await pedirConReintentos(url, 'los metadatos de Gutendex');
    const datos = await respuesta.json();
    libros.push(...datos.results);
    url = datos.next; // null cuando no hay más páginas
  }
  return libros;
}

// -----------------------------------------------------------------------------
// Paso 2 (plan B): metadatos del catálogo oficial de Project Gutenberg
// -----------------------------------------------------------------------------

/**
 * Convierte un texto CSV en una lista de filas (cada fila, una lista de campos).
 *
 * No basta con split('\n') y split(','): los campos entre comillas pueden
 * contener comas, saltos de línea y comillas dobles escapadas ("").
 */
function leerCsv(texto) {
  const filas = [];
  let fila = [];
  let campo = '';
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];

    if (entreComillas) {
      if (c !== '"') {
        campo += c;
      } else if (texto[i + 1] === '"') {
        campo += '"'; // "" dentro de un campo significa una comilla literal
        i++;
      } else {
        entreComillas = false;
      }
    } else if (c === '"') {
      entreComillas = true;
    } else if (c === ',') {
      fila.push(campo);
      campo = '';
    } else if (c === '\n') {
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else if (c !== '\r') {
      campo += c;
    }
  }

  // Última fila, si el archivo no termina en salto de línea
  if (campo !== '' || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
}

/** Separa una lista del CSV ("a; b; c") en sus elementos. */
function separarLista(texto) {
  return texto.split(';').map((parte) => parte.trim()).filter(Boolean);
}

/** Convierte "1890", "621?" o "71 BCE" en un número (negativo si es a. C.). */
function leerAnio(texto) {
  if (!texto) return null;
  const anio = parseInt(texto, 10);
  return texto.includes('BCE') ? -anio : anio;
}

/** Convierte "Lovecraft, H. P. (Howard Phillips), 1890-1937" al formato de Gutendex. */
function leerPersona(texto) {
  // Las fechas van al final y puede faltar una: "1890-1937", "1866-", "-1742"
  const partes = texto.match(/^(.+), (\d+\??(?: BCE)?)?-(\d+\??(?: BCE)?)?$/);
  if (!partes) return { name: texto, birth_year: null, death_year: null };
  return { name: partes[1], birth_year: leerAnio(partes[2]), death_year: leerAnio(partes[3]) };
}

/**
 * Saca los autores de la columna "Authors" del CSV.
 *
 * Ejemplo: "Lovecraft, H. P. (Howard Phillips), 1890-1937; Bok, Hannes, 1914-1964 [Illustrator]"
 * Quien lleva un papel entre corchetes (ilustrador, traductor...) no es autor,
 * y Gutendex tampoco lo incluye en "authors", así que lo descartamos.
 */
function leerAutores(texto) {
  return separarLista(texto)
    .filter((persona) => !/\[[^\]]+\]$/.test(persona))
    .map(leerPersona);
}

/** Saca los traductores de la misma columna: los que llevan "[Translator]". */
function leerTraductores(texto) {
  const marca = /\s*\[Translator\]$/;
  return separarLista(texto)
    .filter((persona) => marca.test(persona))
    .map((persona) => leerPersona(persona.replace(marca, '')));
}

/**
 * Convierte una fila del CSV (como objeto columna → valor) en un libro con la
 * misma forma que los de Gutendex. Así el resto del script no nota la diferencia.
 */
function libroDesdeCsv(fila) {
  const id = Number(fila['Text#']);
  const formatos = {};
  // El catálogo también tiene audios, imágenes, etc., que no tienen texto plano
  if (fila.Type === 'Text') {
    formatos['text/plain; charset=utf-8'] = `${WEB_GUTENBERG}/ebooks/${id}.txt.utf-8`;
  }

  return {
    id,
    // Los subtítulos van en líneas aparte: los unimos en una sola ("Título: subtítulo")
    title: fila.Title.trim().replace(/\s*\n\s*/, ': ').replace(/\s*\n\s*/g, '; '),
    authors: leerAutores(fila.Authors),
    translators: leerTraductores(fila.Authors),
    languages: separarLista(fila.Language),
    subjects: separarLista(fila.Subjects),
    bookshelves: separarLista(fila.Bookshelves),
    // El CSV no trae resúmenes ni derechos: se piden aparte (ver completarConFicha)
    summaries: [],
    copyright: null,
    formats: formatos,
  };
}

/** Descarga el catálogo oficial (unos 20 MB) y devuelve los libros pedidos. */
async function obtenerMetadatosDelCsv(ids) {
  const respuesta = await pedirConReintentos(
    URL_CATALOGO_CSV,
    'el catálogo de Project Gutenberg',
    TIEMPO_MAXIMO_CSV_MS
  );
  const [cabecera, ...filas] = leerCsv(await respuesta.text());

  // Si cambia el formato (o nos llega una página de error), mejor parar aquí
  const columnas = ['Text#', 'Type', 'Title', 'Language', 'Authors', 'Subjects', 'Bookshelves'];
  const ausentes = columnas.filter((columna) => !cabecera?.includes(columna));
  if (ausentes.length > 0) {
    throw new Error(`El catálogo de Project Gutenberg no tiene las columnas esperadas: ${ausentes.join(', ')}.`);
  }

  const buscados = new Set(ids);
  const columnaId = cabecera.indexOf('Text#');
  return filas
    .filter((fila) => buscados.has(Number(fila[columnaId])))
    .map((fila) => libroDesdeCsv(Object.fromEntries(cabecera.map((nombre, i) => [nombre, fila[i] ?? '']))));
}

/**
 * Pide los metadatos a Gutendex y, si falla, al catálogo oficial.
 * Devuelve también el nombre de la fuente, para los mensajes.
 */
async function obtenerMetadatosConPlanB(ids) {
  try {
    console.log('Pidiendo metadatos a Gutendex...');
    return { fuente: 'Gutendex', libros: await obtenerMetadatos(ids) };
  } catch (error) {
    console.warn(`⚠ Gutendex ha fallado: ${error.message}`);
    console.log('Plan B: descargando el catálogo oficial de Project Gutenberg (unos 20 MB)...');
    return { fuente: 'El catálogo de Project Gutenberg', libros: await obtenerMetadatosDelCsv(ids) };
  }
}

// -----------------------------------------------------------------------------
// Derechos y resúmenes: descartar traducciones y completar lo que falte
// -----------------------------------------------------------------------------

/**
 * Indica si la obra es una traducción, es decir, si tiene algún traductor.
 * Ojo: si Gutenberg no acredita al traductor, la obra parecerá original. Por
 * eso conviene revisar a mano cada colección nueva.
 */
function esTraduccion(libro) {
  return (libro.translators ?? []).length > 0;
}

/**
 * Lee los derechos en EE. UU. de la ficha RDF de un libro, con los mismos
 * valores que usa Gutendex: false (dominio público), true (protegida) o
 * null (no se sabe).
 */
function leerCopyrightRdf(rdf) {
  const derechos = rdf.match(/<dcterms:rights[^>]*>\s*([^<]*)/)?.[1] ?? '';
  if (derechos.startsWith('Public domain in the USA.')) return false;
  if (derechos.startsWith('Copyrighted.')) return true;
  return null;
}

/**
 * Lee el resumen de la ficha RDF, o null si no tiene. Gutenberg los genera
 * automáticamente y lo avisa al final del texto; conservamos ese aviso.
 */
function leerResumenRdf(rdf) {
  const resumen = rdf.match(/<pgterms:marc520[^>]*>([^<]*)/)?.[1].trim();
  if (!resumen) return null;

  // En XML, algunos caracteres van codificados (&amp; es "&"). El &amp; se
  // cambia el último, para no decodificar dos veces.
  return resumen
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Completa los derechos en EE. UU. y el resumen si faltan (pasa con el plan B).
 * Los toma del catálogo anterior o, si tampoco están ahí, de la ficha del libro
 * en gutenberg.org. Si la ficha falla, la obra se importa igual, con null.
 */
async function completarConFicha(libro, anterior) {
  libro.copyright ??= anterior?.copyright ?? null;
  if (!libro.summaries?.length) {
    libro.summaries = anterior?.resumen ? [anterior.resumen] : [];
  }
  if (libro.copyright !== null && libro.summaries.length > 0) return;

  try {
    const respuesta = await pedirConReintentos(
      `${WEB_GUTENBERG}/ebooks/${libro.id}.rdf`,
      `la ficha del libro ${libro.id}`
    );
    const rdf = await respuesta.text();
    libro.copyright ??= leerCopyrightRdf(rdf);

    const resumen = leerResumenRdf(rdf);
    if (libro.summaries.length === 0 && resumen) libro.summaries = [resumen];
  } catch (error) {
    console.warn(`   ⚠ No se ha podido leer la ficha del libro: ${error.message}`);
  }
  await esperar(ESPERA_ENTRE_DESCARGAS_MS); // para no saturar el servidor
}

// -----------------------------------------------------------------------------
// Pasos 3 y 4: descargar y limpiar el texto
// -----------------------------------------------------------------------------

/**
 * Elige la URL del texto plano. Preferimos "text/plain; charset=utf-8";
 * si no existe, usamos cualquier otra variante de text/plain como plan B.
 */
function urlDelTexto(formatos) {
  if (formatos['text/plain; charset=utf-8']) {
    return formatos['text/plain; charset=utf-8'];
  }
  const alternativa = Object.keys(formatos).find((tipo) => tipo.startsWith('text/plain'));
  return alternativa ? formatos[alternativa] : null;
}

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

/**
 * Descarga y guarda un libro, salvo que ya exista en disco.
 * Devuelve true si ha descargado algo (para saber si hay que esperar luego).
 */
async function importarTexto(libro, recortes) {
  const rutaLibro = path.join(CARPETA_LIBROS, `${libro.id}.txt`);

  if (fs.existsSync(rutaLibro)) {
    console.log('   ✓ Ya estaba descargado, se omite.');
    return false;
  }

  const url = urlDelTexto(libro.formats);
  if (!url) {
    console.warn('   ⚠ Esta obra no tiene versión en texto plano; se omite el texto.');
    return false;
  }

  console.log(`   ↓ Descargando ${url}`);
  const respuesta = await pedirConReintentos(url, `el texto del libro ${libro.id}`);
  const textoOriginal = await respuesta.text();
  if (vieneDeGutenbergDE(textoOriginal)) {
    console.warn('   ⚠ El texto procede de Projekt Gutenberg-DE, que tiene sus propias condiciones de uso. Busca otra edición.');
  }
  const textoLimpio = aplicarRecortes(limpiarTexto(textoOriginal), recortes);

  fs.writeFileSync(rutaLibro, textoLimpio, 'utf-8');
  const kb = Math.round(Buffer.byteLength(textoLimpio) / 1024);
  console.log(`   ✓ Guardado en datos/libros/${libro.id}.txt (${kb} KB)`);
  return true;
}

// -----------------------------------------------------------------------------
// Paso 6: construir el catálogo
// -----------------------------------------------------------------------------

/** Lee el catálogo anterior (si existe) para conservar las fechas de importación. */
function leerCatalogoAnterior() {
  if (!fs.existsSync(RUTA_CATALOGO)) return new Map();
  try {
    const anterior = JSON.parse(fs.readFileSync(RUTA_CATALOGO, 'utf-8'));
    // Un Map nos permite buscar rápido una obra por su id
    return new Map(anterior.obras.map((obra) => [obra.id, obra]));
  } catch {
    console.warn('⚠ No se pudo leer el catálogo anterior; se creará uno nuevo.');
    return new Map();
  }
}

/**
 * Convierte un libro de Gutendex en una entrada de nuestro catálogo.
 * Los "ajustes" vienen de las colecciones (ver reunirObras).
 */
function crearEntradaCatalogo(libro, anterior, ajustes = {}) {
  return {
    id: libro.id,
    titulo: ajustes.titulo ?? libro.title,
    tematicas: ajustes.tematicas ?? [],
    formato: ajustes.formato ?? 'prosa',
    autores: libro.authors.map((autor) => ({
      nombre: autor.name,
      nacimiento: autor.birth_year,
      muerte: autor.death_year,
    })),
    idiomas: libro.languages,
    temas: libro.subjects,
    estanterias: libro.bookshelves,
    // Manda el resumen que ya hubiera en el catálogo, porque los reescribimos a
    // mano. Los de Gutenberg ("summaries") solo sirven para las obras nuevas
    resumen: anterior?.resumen ?? libro.summaries?.[0] ?? null,
    // Solo si el resumen no está en el idioma de la obra. Se escribe a mano
    idiomaResumen: anterior?.idiomaResumen,
    // No usamos las portadas de Gutenberg: suelen ser cubiertas de revista con
    // dibujos de otros artistas, que pueden seguir protegidos en la UE.
    // Las nuestras las crea portadas.js; aquí solo conservamos la que ya hubiera
    portada: anterior?.portada ?? null,
    // Dirección del audiolibro, si la obra tiene uno. Se escribe a mano
    audio: anterior?.audio ?? null,
    // true si la ficha debe avisar de que la obra refleja prejuicios de su época.
    // Se decide al revisar la colección y se escribe a mano
    notaPrejuicios: anterior?.notaPrejuicios ?? false,
    fuente: `https://www.gutenberg.org/ebooks/${libro.id}`,
    // Derechos en EE. UU.: false = dominio público, true = protegida, null = no se sabe
    copyright: libro.copyright ?? anterior?.copyright ?? null,
    // Si la obra ya estaba en el catálogo, mantenemos su fecha original
    fechaImportacion: anterior?.fechaImportacion ?? new Date().toISOString(),
    // Lo calcula derechos.js. Si aún no existe (undefined), no se escribe en el JSON
    derechos: anterior?.derechos,
  };
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

async function main() {
  console.log('📚 La Barraca — importador de Project Gutenberg\n');

  // 1. Leer las colecciones
  const colecciones = leerColecciones();
  for (const { nombre, ids: suyos } of colecciones) console.log(`Colección: "${nombre}" (${suyos.length} obras)`);
  console.log();
  const ajustes = reunirObras(colecciones);
  const ids = [...ajustes.keys()];

  // Creamos las carpetas de datos si no existen (recursive: también las intermedias)
  fs.mkdirSync(CARPETA_LIBROS, { recursive: true });

  // 2. Metadatos
  const { fuente, libros: recibidos } = await obtenerMetadatosConPlanB(ids);
  console.log(`✓ Recibidos metadatos de ${recibidos.length} obras.\n`);

  // Avisamos si la fuente no conoce algún ID
  const idsRecibidos = new Set(recibidos.map((libro) => libro.id));
  const faltan = ids.filter((id) => !idsRecibidos.has(id));
  if (faltan.length > 0) {
    console.warn(`⚠ ${fuente} no devolvió estos IDs: ${faltan.join(', ')}\n`);
  }

  // Solo publicamos originales: descartamos las traducciones
  const libros = recibidos.filter((libro) => !esTraduccion(libro));
  for (const libro of recibidos.filter(esTraduccion)) {
    const traductores = libro.translators.map((persona) => persona.name).join('; ');
    console.warn(`⚠ "${libro.title}" (id ${libro.id}) es una traducción de ${traductores}: se omite.\n`);
  }

  // Ordenamos los libros en el mismo orden que las colecciones
  libros.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  // 3, 4 y 5. Descargar, limpiar y guardar los textos
  const catalogoAnterior = leerCatalogoAnterior();
  const recortes = leerRecortes();
  const obras = [];
  const errores = [];
  let descargados = 0;

  for (const [indice, libro] of libros.entries()) {
    console.log(`[${indice + 1}/${libros.length}] ${libro.title} (id ${libro.id})`);

    try {
      // Si la descarga anterior fue real, esperamos para no saturar el servidor
      if (descargados > 0 && !fs.existsSync(path.join(CARPETA_LIBROS, `${libro.id}.txt`))) {
        await esperar(ESPERA_ENTRE_DESCARGAS_MS);
      }
      if (await importarTexto(libro, recortes[libro.id])) descargados++;

      const anterior = catalogoAnterior.get(libro.id);
      await completarConFicha(libro, anterior);
      obras.push(crearEntradaCatalogo(libro, anterior, ajustes.get(libro.id)));
    } catch (error) {
      // Un libro que falla no detiene a los demás
      console.error(`   ✗ Error: ${error.message}`);
      errores.push(libro.id);
    }
  }

  // 6. Guardar el catálogo
  const catalogo = {
    colecciones: colecciones.map(({ nombre, descripcion }) => ({ nombre, descripcion })),
    actualizado: new Date().toISOString(),
    obras,
  };
  // JSON.stringify con 2 espacios para que el archivo sea legible
  fs.writeFileSync(RUTA_CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf-8');

  // Resumen final
  console.log('\n──────────────── Resumen ────────────────');
  console.log(`Obras en el catálogo: ${obras.length}`);
  console.log(`Libros descargados ahora: ${descargados}`);
  if (errores.length > 0) {
    console.log(`Obras con errores: ${errores.join(', ')} (vuelve a ejecutar el script para reintentarlas)`);
  }
  console.log(`Catálogo guardado en datos/catalogo.json`);
  console.log('Siguientes pasos:');
  console.log('  node scripts/derechos.js (calcula los derechos por país)');
  console.log('  node scripts/portadas.js (crea las portadas)');
}

// Solo ejecutamos main() si lanzamos este archivo directamente con
// "node scripts/importar.js". Si otro archivo lo importa con require()
// (por ejemplo, para probar limpiarTexto), no se pone a descargar nada.
if (require.main === module) {
  // Si algo falla sin control, lo mostramos y salimos con código 1
  main().catch((error) => {
    console.error(`\n✗ La importación se ha detenido: ${error.message}`);
    process.exit(1);
  });
}

module.exports = {
  limpiarTexto,
  leerCsv,
  leerAutores,
  libroDesdeCsv,
  esTraduccion,
  leerCopyrightRdf,
  leerResumenRdf,
  reunirObras,
  aplicarRecortes,
  vieneDeGutenbergDE,
  crearEntradaCatalogo,
};
