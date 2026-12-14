// =============================================================================
// importar.js — Importa obras de Project Gutenberg para "La Barraca"
//
// Qué hace:
//   1. Lee una colección (lista de IDs) desde colecciones/horror-cosmico.json
//   2. Pide los metadatos de esas obras a la API de Gutendex
//   3. Descarga el texto plano de cada obra (si no lo tenemos ya)
//   4. Quita la cabecera y el pie de licencia de Project Gutenberg
//   5. Guarda cada texto en datos/libros/<id>.txt
//   6. Genera datos/catalogo.json con los metadatos de todas las obras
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

const RUTA_COLECCION = path.join(RAIZ, 'colecciones', 'horror-cosmico.json');
const CARPETA_LIBROS = path.join(RAIZ, 'datos', 'libros');
const RUTA_CATALOGO = path.join(RAIZ, 'datos', 'catalogo.json');

const API_GUTENDEX = 'https://gutendex.com/books/';

const ESPERA_ENTRE_DESCARGAS_MS = 2000; // 2 segundos entre descargas de libros
const MAX_REINTENTOS = 3; // reintentos extra si una petición falla
const ESPERA_BASE_REINTENTO_MS = 3000; // 3 s, 6 s, 9 s... (crece en cada reintento)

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
 * @returns {Promise<Response>} La respuesta, si fue correcta
 */
async function pedirConReintentos(url, descripcion) {
  const totalIntentos = 1 + MAX_REINTENTOS;

  for (let intento = 1; intento <= totalIntentos; intento++) {
    let motivo; // por qué ha fallado este intento (para el mensaje)

    try {
      const respuesta = await fetch(url, {
        // Nos identificamos de forma genérica: es una buena práctica
        headers: { 'User-Agent': 'LaBarraca-importador/1.0' },
        // Si en 60 s no hay respuesta, lo damos por fallido
        signal: AbortSignal.timeout(60_000),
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
// Paso 1: leer la colección
// -----------------------------------------------------------------------------

function leerColeccion() {
  const contenido = fs.readFileSync(RUTA_COLECCION, 'utf-8');
  const coleccion = JSON.parse(contenido);

  if (!Array.isArray(coleccion.ids) || coleccion.ids.length === 0) {
    throw new Error(`La colección ${RUTA_COLECCION} no tiene una lista "ids" válida.`);
  }
  return coleccion;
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
 * Descarga y guarda un libro, salvo que ya exista en disco.
 * Devuelve true si ha descargado algo (para saber si hay que esperar luego).
 */
async function importarTexto(libro) {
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
  const textoLimpio = limpiarTexto(textoOriginal);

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

/** Convierte un libro de Gutendex en una entrada de nuestro catálogo. */
function crearEntradaCatalogo(libro, anterior) {
  return {
    id: libro.id,
    titulo: libro.title,
    autores: libro.authors.map((autor) => ({
      nombre: autor.name,
      nacimiento: autor.birth_year,
      muerte: autor.death_year,
    })),
    idiomas: libro.languages,
    temas: libro.subjects,
    estanterias: libro.bookshelves,
    // "summaries" puede no existir o estar vacío: en ese caso, null
    resumen: libro.summaries?.[0] ?? null,
    portada: libro.formats['image/jpeg'] ?? null,
    fuente: `https://www.gutenberg.org/ebooks/${libro.id}`,
    // Si la obra ya estaba en el catálogo, mantenemos su fecha original
    fechaImportacion: anterior?.fechaImportacion ?? new Date().toISOString(),
  };
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

async function main() {
  console.log('📚 La Barraca — importador de Project Gutenberg\n');

  // 1. Leer la colección
  const coleccion = leerColeccion();
  console.log(`Colección: "${coleccion.nombre}" (${coleccion.ids.length} obras)\n`);

  // Creamos las carpetas de datos si no existen (recursive: también las intermedias)
  fs.mkdirSync(CARPETA_LIBROS, { recursive: true });

  // 2. Metadatos
  console.log('Pidiendo metadatos a Gutendex...');
  const libros = await obtenerMetadatos(coleccion.ids);
  console.log(`✓ Recibidos metadatos de ${libros.length} obras.\n`);

  // Avisamos si Gutendex no conoce algún ID
  const idsRecibidos = new Set(libros.map((libro) => libro.id));
  const faltan = coleccion.ids.filter((id) => !idsRecibidos.has(id));
  if (faltan.length > 0) {
    console.warn(`⚠ Gutendex no devolvió estos IDs: ${faltan.join(', ')}\n`);
  }

  // Ordenamos los libros en el mismo orden que la colección
  libros.sort((a, b) => coleccion.ids.indexOf(a.id) - coleccion.ids.indexOf(b.id));

  // 3, 4 y 5. Descargar, limpiar y guardar los textos
  const catalogoAnterior = leerCatalogoAnterior();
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
      if (await importarTexto(libro)) descargados++;

      obras.push(crearEntradaCatalogo(libro, catalogoAnterior.get(libro.id)));
    } catch (error) {
      // Un libro que falla no detiene a los demás
      console.error(`   ✗ Error: ${error.message}`);
      errores.push(libro.id);
    }
  }

  // 6. Guardar el catálogo
  const catalogo = {
    coleccion: coleccion.nombre,
    descripcion: coleccion.descripcion,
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

module.exports = { limpiarTexto };
