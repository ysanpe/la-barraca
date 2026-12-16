// =============================================================================
// traducciones.js — Importa las traducciones de las obras del catálogo
//
// Qué hace:
//   1. Lee colecciones/traducciones.json: para cada obra, sus traducciones
//   2. Descarga de Project Gutenberg o de Wikisource los originales que falten
//   3. Los convierte a nuestro formato: datos/libros/<obra>.<idioma>.json
//   4. Las añade al catálogo, en el campo "traducciones" de cada obra
//
// La lista se escribe a mano, después de comprobar quién tradujo cada edición y cuándo
// murió. Sin esos datos no se puede saber si es libre, y no se añade.
//
// "textos" son los números de Project Gutenberg: más de uno, si va en varios tomos. Los
// recortes y correcciones de cada uno están en colecciones/recortes.json.
// Las de Wikisource llevan además "wikisource": su idioma, la obra (para el enlace) y las
// páginas que hay que descargar. Wikisource no dice si son libres en EE. UU., así que se
// calcula con "publicada", el año en que salió la traducción: lo son a los 95 años.
//
// "resumen" es el de la ficha, escrito en el idioma de la traducción.
// "formato" solo hace falta si no es el de la obra (un poema traducido en prosa).
// "incompleta" es para las que se saltan pasajes del original: el lector lo avisa.
//
// Uso:  node scripts/traducciones.js   (después de importar.js y antes de derechos.js)
// =============================================================================

const fs = require('node:fs');
const path = require('node:path');
const { esperar, leerCopyrightRdf, pedirConReintentos } = require('./importar.js');
const { convertirObra, edicionesDe, guardarLibro, guardarOriginal, leerOriginal, numeroOriginal } = require('./libros.js');
const { descargarWikisource, enlaceWikisource } = require('./wikisource.js');

const RAIZ = path.join(__dirname, '..');
const RUTA_CATALOGO = path.join(RAIZ, 'datos', 'catalogo.json');
const RUTA_TRADUCCIONES = path.join(RAIZ, 'colecciones', 'traducciones.json');
const GUTENBERG = 'https://www.gutenberg.org/ebooks';
const ESPERA_MS = 2000; // entre descargas, para no saturar el servidor

async function descargar(url, descripcion) {
  const respuesta = await pedirConReintentos(url, descripcion);
  await esperar(ESPERA_MS);
  return Buffer.from(await respuesta.arrayBuffer());
}

/** Prepara una traducción para el catálogo, y descarga lo que falte. */
async function importarTraduccion({ idioma, titulo, traductor, resumen, textos, formato, incompleta = false, publicada, wikisource }, anterior) {
  const datos = { idioma, titulo, traductor, resumen, textos, ...(formato && { formato }), ...(publicada && { publicada }), incompleta };
  if (wikisource) {
    const fuente = enlaceWikisource(wikisource);
    if (!leerOriginal(textos[0])) guardarOriginal(textos[0], await descargarWikisource(wikisource), undefined, fuente);
    const copyright = new Date().getFullYear() <= publicada + 95;
    return { ...datos, fuente, copyright, derechos: anterior?.derechos };
  }
  for (const id of textos) {
    if (!leerOriginal(id)) guardarOriginal(id, await descargar(`${GUTENBERG}/${numeroOriginal(id)}.txt.utf-8`, `el texto ${id}`));
  }
  // Derechos en EE. UU., como en importar.js: false = dominio público, null = no se sabe
  let copyright = anterior?.copyright ?? null;
  if (copyright === null) {
    const derechos = [];
    for (const id of textos) derechos.push(leerCopyrightRdf((await descargar(`${GUTENBERG}/${numeroOriginal(id)}.rdf`, `la ficha ${id}`)).toString('utf-8')));
    if (derechos.includes(true)) copyright = true;
    else if (!derechos.includes(null)) copyright = false;
  }
  return { ...datos, fuente: `${GUTENBERG}/${numeroOriginal(textos[0])}`, copyright, derechos: anterior?.derechos };
}

async function main() {
  const catalogo = JSON.parse(fs.readFileSync(RUTA_CATALOGO, 'utf-8'));
  const lista = JSON.parse(fs.readFileSync(RUTA_TRADUCCIONES, 'utf-8'));
  const desconocidas = Object.keys(lista).filter((id) => !catalogo.obras.some((obra) => obra.id === Number(id)));
  if (desconocidas.length > 0) throw new Error(`estas obras no están en el catálogo: ${desconocidas.join(', ')}`);

  let total = 0;
  for (const obra of catalogo.obras) {
    const anteriores = obra.traducciones ?? [];
    delete obra.traducciones;
    if (!lista[obra.id]) continue;
    obra.traducciones = [];
    for (const traduccion of lista[obra.id]) {
      const anterior = anteriores.find(({ idioma, textos }) => idioma === traduccion.idioma && String(textos) === String(traduccion.textos));
      obra.traducciones.push(await importarTraduccion(traduccion, anterior));
    }
    for (const edicion of edicionesDe(obra).slice(1)) {
      guardarLibro(convertirObra(edicion));
      console.log(`✓ ${obra.titulo} → ${edicion.titulo} (${edicion.idiomas[0]})`);
      total++;
    }
  }
  fs.writeFileSync(RUTA_CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf-8');
  console.log(`\n${total} traducciones en el catálogo. Siguiente paso: node scripts/derechos.js`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`✗ No se han podido importar las traducciones: ${error.message}`);
    process.exit(1);
  });
}
