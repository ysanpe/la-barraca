// =============================================================================
// derechos.js — Calcula los derechos de autor de cada obra de "La Barraca"
//
// Qué hace:
//   1. Lee datos/catalogo.json (lo genera importar.js)
//   2. Calcula si cada obra es de dominio público en la UE, España y EE. UU.
//   3. Guarda el resultado en el campo "derechos" de cada obra
//
// Uso:      node scripts/derechos.js
// Pruebas:  node --test
//
// Conviene ejecutarlo después de cada importación y al empezar cada año, porque
// el 1 de enero pasan obras nuevas al dominio público.
//
// Las traducciones tienen derechos propios: se calculan con los autores y con quien
// traduce, y quedan guardados en cada una.
// =============================================================================

const fs = require('node:fs');
const path = require('node:path');

const RUTA_CATALOGO = path.join(__dirname, '..', 'datos', 'catalogo.json');
const RUTA_PUBLICACION = path.join(__dirname, '..', 'colecciones', 'publicacion.json');
const RUTA_REGISTRO = path.join(__dirname, '..', 'docs', 'derechos.md');

// Año de publicación de cada obra y traducción, y en qué se basa (ver colecciones/publicacion.json)
const PUBLICACION = JSON.parse(fs.readFileSync(RUTA_PUBLICACION, 'utf-8'));
const publicacionObra = (obra) => (obra.id === undefined ? undefined : PUBLICACION.obras[obra.id]);
const publicacionTraduccion = (obra, traduccion) => (obra.id === undefined ? undefined : PUBLICACION.traducciones[`${obra.id}-${traduccion.idioma}`]);

// -----------------------------------------------------------------------------
// Reglas
// -----------------------------------------------------------------------------

const PLAZO_GENERAL = 70; // años tras la muerte del autor: UE y regla general en España

// España: los autores fallecidos antes del 7 de diciembre de 1987 conservan el
// plazo de 80 años de la ley de 1879.
const PLAZO_ESPANA_ANTIGUO = 80;
const ANIO_CAMBIO_ESPANA = 1987;

/** Los derechos duran hasta el 31 de diciembre: la obra es libre el 1 de enero siguiente. */
function primerAnioLibre(anioMuerte, plazo) {
  return anioMuerte + plazo + 1;
}

/**
 * Plazo que se aplica en España según el año de la muerte.
 *
 * Del autor solo conocemos el año, no el día. Si murió en 1987 no sabemos si
 * fue antes o después del 7 de diciembre, así que usamos el plazo largo por
 * prudencia (y calcularDerechos marca la obra para revisarla a mano).
 */
function plazoEspana(anioMuerte) {
  return anioMuerte <= ANIO_CAMBIO_ESPANA ? PLAZO_ESPANA_ANTIGUO : PLAZO_GENERAL;
}

// Si no se sabe quién escribió o tradujo algo, o cuándo murió, solo lo damos por libre si se
// publicó antes de 1860. Suponemos que tenía al menos 20 años y que no pasó de los 100: es
// decir, que murió como mucho 80 años después de publicarlo.
const ANIO_ANTIGUO = 1860;
const VIDA_TRAS_PUBLICAR = 80;

/** Años de muerte de unas personas. null si no se sabe y la publicación no es lo bastante antigua. */
function aniosDeMuerte(personas, publicada) {
  const supuesta = publicada < ANIO_ANTIGUO ? publicada + VIDA_TRAS_PUBLICAR : null;
  if (personas.length === 0) return [supuesta]; // anónimo
  return personas.map(({ muerte }) => muerte ?? supuesta);
}

/**
 * Año de la última muerte, o null si falta alguna. Con varios autores, el plazo
 * empieza a contar cuando muere el último.
 */
function anioUltimaMuerte(muertes) {
  if (!muertes.every(Number.isInteger)) return null;
  return Math.max(...muertes);
}

// EE. UU. no cuenta desde la muerte, sino desde la publicación: lo publicado hasta 1977
// queda protegido 95 años, hasta el 31 de diciembre. Así que en 2026 es libre todo lo
// publicado antes de 1931 (https://www.copyright.gov/help/faq/faq-duration.html,
// 17 U.S.C. § 304). Las obras estadounidenses de 1931 a 1963 cuyos derechos no se
// renovaron también son libres: se apuntan a mano como "sin-renovar", con "origen": "EE. UU.".
// A las extranjeras no les vale: la URAA (1996) les devolvió los 95 años aunque no se
// hubieran renovado (https://www.copyright.gov/circs/circ38b.pdf). Por eso, si a una obra que
// no es estadounidense se le pone "sin-renovar", la marca no cuenta.
const PLAZO_EEUU = 95;
// Sin renovar, los derechos se acababan a los 28 años, el 31 de diciembre: lo publicado en
// 1936 es libre desde el 1 de enero de 1965
const PLAZO_SIN_RENOVAR = 28;

/**
 * Derechos en EE. UU. de un texto, con el motivo:
 *   - "publicacion": se publicó hace más de 95 años
 *   - "sin-renovar": obra estadounidense cuyos derechos no se renovaron
 * "copyright" es lo que dice Project Gutenberg: si dice que está protegida, manda eso.
 */
function derechosEeuu({ publicada, eeuu, origen, copyright }, anioActual) {
  if (copyright === true) return { libre: false, desde: Number.isInteger(publicada) ? publicada + PLAZO_EEUU + 1 : null, motivo: 'gutenberg' };
  if (Number.isInteger(publicada)) {
    const desde = publicada + PLAZO_EEUU + 1;
    if (anioActual >= desde) return { libre: true, desde, motivo: 'publicacion' };
    if (eeuu === 'sin-renovar' && origen === 'EE. UU.') return { libre: true, desde: publicada + PLAZO_SIN_RENOVAR + 1, motivo: 'sin-renovar' };
    return { libre: false, desde, motivo: 'publicacion' };
  }
  return { libre: null, desde: null, motivo: null };
}

/** Lo de EE. UU. de dos textos juntos (obra y traducción): libre solo si lo son los dos. */
function juntarEeuu(a, b) {
  if (a.libre === false || b.libre === false) return a.libre === false ? a : b;
  if (a.libre === null || b.libre === null) return { libre: null, desde: null, motivo: null };
  return (b.desde ?? 0) > (a.desde ?? 0) ? b : a;
}

// -----------------------------------------------------------------------------
// Cálculo
// -----------------------------------------------------------------------------

/**
 * Calcula los derechos de una obra del catálogo.
 *
 * En cada territorio:
 *   - libre: true, false o null (no se sabe)
 *   - desde: año en que es (o será) libre, o null si no se sabe
 *
 * @param {object} obra - Obra del catálogo, con "autores", "copyright" y, si es anónima, "publicada"
 * @param {number} [anioActual] - Se puede fijar para las pruebas
 * @param {number[]} [otrasMuertes] - Las de quienes la tradujeron
 */
function calcularDerechos(obra, anioActual = new Date().getFullYear(), otrasMuertes = []) {
  const muerte = anioUltimaMuerte([...aniosDeMuerte(obra.autores ?? [], obra.publicada), ...otrasMuertes]);

  const territorio = (plazo) => {
    if (muerte === null) return { libre: null, desde: null };
    const desde = primerAnioLibre(muerte, plazo);
    return { libre: anioActual >= desde, desde };
  };

  const eeuu = obra.eeuuCalculado ?? derechosEeuu({ ...obra, ...publicacionObra(obra) }, anioActual);

  return {
    revisarAMano: muerte === null || muerte === ANIO_CAMBIO_ESPANA || eeuu.libre === null,
    ue: territorio(PLAZO_GENERAL),
    espana: territorio(plazoEspana(muerte)),
    eeuu,
  };
}

/** Derechos de una traducción: no es libre hasta que lo son la obra y el trabajo de quien traduce. */
function calcularDerechosTraduccion(obra, traduccion, anioActual = new Date().getFullYear()) {
  const { traductor, publicada } = traduccion;
  // En EE. UU. hace falta que lo sean las dos: la obra y la traducción
  const eeuu = juntarEeuu(
    derechosEeuu({ ...obra, ...publicacionObra(obra) }, anioActual),
    derechosEeuu({ ...traduccion, ...publicacionTraduccion(obra, traduccion) }, anioActual)
  );
  return calcularDerechos({ ...obra, eeuuCalculado: eeuu }, anioActual, aniosDeMuerte([traductor], publicada));
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

/** Texto corto para la consola: "libre desde 2008", "protegida hasta 2039"... */
function describir({ libre, desde }) {
  if (libre === null) return 'sin datos';
  if (libre) return desde === null ? 'libre' : `libre desde ${desde}`;
  return desde === null ? 'protegida' : `protegida, libre en ${desde}`;
}

// -----------------------------------------------------------------------------
// Registro: docs/derechos.md, una fila por obra y por traducción
// -----------------------------------------------------------------------------

const esLibre = (derechos) => !derechos.revisarAMano && [derechos.ue, derechos.espana, derechos.eeuu].every(({ libre }) => libre === true);

/**
 * "Austen, Jane (†1817)"; varias personas, separadas por punto y coma. Si no se sabe quién
 * es o cuándo murió y el texto es de antes de 1860, se da el año de muerte que se supone.
 */
function personas(lista, publicada, anonimo = 'Anónimo') {
  const muerte = (anio) => {
    if (anio) return `†${anio}`;
    return publicada < ANIO_ANTIGUO ? `muerte supuesta como muy tarde en ${publicada + VIDA_TRAS_PUBLICAR}` : 'muerte desconocida';
  };
  const conNombre = lista.filter(({ nombre }) => nombre);
  if (conNombre.length === 0) return publicada < ANIO_ANTIGUO ? `${anonimo} (${muerte(null)})` : anonimo;
  return conNombre.map(({ nombre, muerte: anio }) => `${nombre} (${muerte(anio)})`).join('; ');
}
const celda = (texto) => String(texto ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');

function describirEeuu(eeuu) {
  if (eeuu.motivo === 'sin-renovar') return `${describir(eeuu)}: derechos no renovados`;
  return describir(eeuu);
}

/** El registro en Markdown. "fecha" es la de la comprobación, AAAA-MM-DD. */
function registro(catalogo, fecha) {
  const anio = Number(fecha.slice(0, 4));
  const filas = [];
  for (const obra of [...catalogo.obras].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))) {
    const derechos = calcularDerechos(obra, anio);
    const publicacion = publicacionObra(obra) ?? {};
    const publicada = publicacion.publicada ?? obra.publicada;
    filas.push([obra.titulo, personas(obra.autores ?? [], publicada), publicada ?? '?', describir(derechos.ue), describir(derechos.espana), describirEeuu(derechos.eeuu), esLibre(derechos) ? 'Sí' : 'No', publicacion.prueba ?? 'Falta', obra.fuente]);
    for (const traduccion of obra.traducciones ?? []) {
      const suyos = calcularDerechosTraduccion(obra, traduccion, anio);
      const datos = publicacionTraduccion(obra, traduccion) ?? {};
      const fuente = traduccion.fuente ?? traduccion.textos.map((id) => `https://www.gutenberg.org/ebooks/${String(id).split('#')[0]}`).join(' ');
      const publicadaTraduccion = datos.publicada ?? traduccion.publicada;
      filas.push([`↳ ${traduccion.titulo} (${traduccion.idioma})`, `Trad.: ${personas(traduccion.traductor ? [traduccion.traductor] : [], publicadaTraduccion, 'Traducción anónima')}`, publicadaTraduccion ?? '?', describir(suyos.ue), describir(suyos.espana), describirEeuu(suyos.eeuu), esLibre(suyos) ? 'Sí' : 'No', datos.prueba ?? 'Falta', fuente]);
    }
  }
  const obras = catalogo.obras.length;
  const traducciones = catalogo.obras.flatMap((obra) => obra.traducciones ?? []).length;
  const publicadas = filas.filter((fila) => fila[6] === 'Sí');
  const obrasPublicadas = publicadas.filter((fila) => !fila[0].startsWith('↳')).length;
  const traduccionesPublicadas = publicadas.length - obrasPublicadas;
  const cuantas = (total, publicadas, nombre) => (total === publicadas ? `las ${total} ${nombre}` : `${publicadas} de las ${total} ${nombre}`);
  const pendientes = filas.length - publicadas.length;
  const avisoPendientes = pendientes === 0 ? '' : ' Lo que lleva un «No» en la tabla todavía no es libre en los tres sitios.';
  const anioEeuu = anio - PLAZO_EEUU; // en EE. UU. es libre lo publicado antes de este año
  return `# Registro de derechos

Antes de publicar un libro en La Barraca compruebo que sea libre en España, en el resto de la UE y en Estados Unidos. Si falla en uno de los tres, no lo publico.

De momento he revisado ${obras} obras y ${traducciones} traducciones. Se publican ${cuantas(obras, obrasPublicadas, 'obras')} y ${cuantas(traducciones, traduccionesPublicadas, 'traducciones')}.${avisoPendientes}

## Qué miro en cada sitio

- **España:** que hayan pasado 80 años desde la muerte del autor o traductor si murió antes del 7 de diciembre de 1987, o 70 si murió después.
- **Resto de la UE:** 70 años desde la muerte.
- **Estados Unidos:** [95 años desde la publicación](https://www.copyright.gov/help/faq/faq-duration.html) ([17 U.S.C. § 304](https://www.law.cornell.edu/uscode/text/17/304)). En ${anio} es libre lo publicado antes de ${anioEeuu}.

Los plazos cuentan desde el 1 de enero siguiente. Si hay varios autores o traductores, cuenta el último en morir.

## Casos especiales

**Obras estadounidenses de 1931 a 1963.** Si nadie renovó los derechos a los 28 años, ya son libres. Es el caso de todo lo que hay aquí publicado a partir de ${anioEeuu}.

**Obras extranjeras en Estados Unidos.** Esa excepción no se la aplico: una ley, la URAA, devolvió en 1996 los derechos a muchas que los habían perdido ([circular 38B](https://www.copyright.gov/circs/circ38b.pdf)). Siempre espero los 95 años.

**Autores o traductores desconocidos, o sin fecha de muerte.** Solo los publico si el texto salió antes de ${ANIO_ANTIGUO}. Así, aunque hubieran vivido ${VIDA_TRAS_PUBLICAR} años más, ya serían libres.

## Libro a libro

En las obras, el año es el de la primera edición; en las traducciones, el de la edición que uso.

| Obra | Autoría | Publicada | UE | España | EE. UU. | Se publica | En qué se basa la fecha | Fuente del texto |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${filas.map((fila) => `| ${fila.map(celda).join(' | ')} |`).join('\n')}

*Última comprobación: ${fecha}. Este archivo lo genera \`node scripts/derechos.js\` con los datos de \`datos/catalogo.json\` y \`colecciones/publicacion.json\`; no lo edites a mano.*
`;
}

function main() {
  if (!fs.existsSync(RUTA_CATALOGO)) {
    throw new Error('No existe datos/catalogo.json. Ejecuta antes: node scripts/importar.js');
  }
  const catalogo = JSON.parse(fs.readFileSync(RUTA_CATALOGO, 'utf-8'));

  console.log('⚖  La Barraca — derechos de autor por país\n');
  for (const obra of catalogo.obras) {
    obra.derechos = calcularDerechos(obra);
    for (const traduccion of obra.traducciones ?? []) traduccion.derechos = calcularDerechosTraduccion(obra, traduccion);
    const { ue, espana, eeuu, revisarAMano } = obra.derechos;
    console.log(`${obra.titulo} (id ${obra.id})`);
    console.log(`   UE: ${describir(ue)} · España: ${describir(espana)} · EE. UU.: ${describir(eeuu)}`);
    if (revisarAMano) console.warn('   ⚠ Revisar a mano');
    for (const { titulo, idioma, derechos } of obra.traducciones ?? []) {
      console.log(`   ↳ ${titulo} (${idioma}) — UE: ${describir(derechos.ue)} · España: ${describir(derechos.espana)} · EE. UU.: ${describir(derechos.eeuu)}`);
      if (derechos.revisarAMano) console.warn('     ⚠ Revisar a mano');
    }
  }

  catalogo.derechosComprobados = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(RUTA_CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf-8');
  fs.mkdirSync(path.dirname(RUTA_REGISTRO), { recursive: true });
  fs.writeFileSync(RUTA_REGISTRO, registro(catalogo, catalogo.derechosComprobados), 'utf-8');
  console.log(`✓ Registro escrito en docs/derechos.md`);

  const porRevisar = catalogo.obras.filter((obra) => obra.derechos.revisarAMano).length;
  console.log(`\n✓ ${catalogo.obras.length} obras actualizadas; ${porRevisar} por revisar a mano.`);
}

// Igual que en importar.js: main() solo se ejecuta al lanzar este archivo
// directamente, no cuando las pruebas lo cargan con require().
if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`✗ No se han podido calcular los derechos: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { calcularDerechos, calcularDerechosTraduccion, derechosEeuu, registro, PUBLICACION, RUTA_REGISTRO };
