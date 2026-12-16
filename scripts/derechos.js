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

  // "copyright" viene de Gutenberg: false = dominio público, true = protegida.
  // Gutenberg no dice desde qué año, así que "desde" es siempre null.
  const copyrightConocido = typeof obra.copyright === 'boolean';

  return {
    revisarAMano: muerte === null || muerte === ANIO_CAMBIO_ESPANA || !copyrightConocido,
    ue: territorio(PLAZO_GENERAL),
    espana: territorio(plazoEspana(muerte)),
    eeuu: { libre: copyrightConocido ? !obra.copyright : null, desde: null },
  };
}

/** Derechos de una traducción: no es libre hasta que lo son la obra y el trabajo de quien traduce. */
function calcularDerechosTraduccion(obra, { traductor, copyright, publicada }, anioActual) {
  // En EE. UU. hace falta que lo sean las dos
  const protegida = obra.copyright === true || copyright === true;
  const conocido = typeof obra.copyright === 'boolean' && typeof copyright === 'boolean';
  return calcularDerechos({ ...obra, copyright: protegida || (conocido ? false : null) }, anioActual, aniosDeMuerte([traductor], publicada));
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

  fs.writeFileSync(RUTA_CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf-8');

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

module.exports = { calcularDerechos, calcularDerechosTraduccion };
